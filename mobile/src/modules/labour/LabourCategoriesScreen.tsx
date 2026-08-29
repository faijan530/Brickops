import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
  AlignLeft,
  CheckCircle2,
  HardHat,
  Layers,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  X,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconHardHat,
  IconPlus,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { labourApi } from './api';
import { useLabourOptions } from './useLabourOptions';

const SUGGESTED_ROLES = [
  'Mistry / Master',
  'Clay Moulder',
  'Kiln Operator',
  'Loader / Unloader',
  'Brick Stacker',
  'Trolley Driver',
  'Machine Operator',
  'Site Supervisor',
  'General Helper',
];

export function LabourCategoriesScreen() {
  const { t } = useTranslation();
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();

  const { categories } = useLabourOptions();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const q = searchQuery.toLowerCase().trim();
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }, [categories, searchQuery]);

  const add = async (customName?: string) => {
    const roleNameToAdd = (customName || name).trim();

    if (mode !== 'OPERATIONAL') {
      setMsg({
        text: t('labour.categoryOnline', {
          defaultValue: 'Connect to the internet to add new categories.',
        }),
        type: 'error',
      });
      return;
    }

    if (roleNameToAdd.length < 2) {
      setMsg({
        text: 'Please enter a valid category name (min 2 characters).',
        type: 'error',
      });
      return;
    }

    // Check duplicate
    if (categories.some((c) => c.name.toLowerCase() === roleNameToAdd.toLowerCase())) {
      setMsg({
        text: `Category "${roleNameToAdd}" already exists.`,
        type: 'error',
      });
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      await labourApi.createCategory(roleNameToAdd, description.trim() || undefined);
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour', 'categories'] }),
        qc.invalidateQueries({ queryKey: ['labour'] }),
      ]);
      setMsg({
        text: `Category "${roleNameToAdd}" added successfully.`,
        type: 'success',
      });
      setName('');
      setDescription('');
    } catch {
      setMsg({
        text: t('labour.categoryFailed', {
          defaultValue: 'Category could not be added.',
        }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const isFormValid = name.trim().length >= 2;

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('labour.categories', { defaultValue: 'Work categories' })}
          subtitle={t('labour.categoriesSubtitle', {
            defaultValue: 'Manage worker designations & job roles',
          })}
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
            {/* Feedback Message */}
            {msg ? (
              <MotionView delay={0} duration={200} translateY={-4}>
                <View
                  style={[
                    styles.msgBanner,
                    msg.type === 'error' ? styles.msgBannerError : styles.msgBannerSuccess,
                  ]}
                >
                  {msg.type === 'error' ? (
                    <ShieldAlert size={18} color="#DC2626" strokeWidth={2.2} />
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

            {/* 2. Add New Category Card */}
            <MotionView delay={15} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={styles.cardHeaderIconTile}>
                      <Layers size={16} color="#0D8A58" />
                    </View>
                    <View>
                      <Text style={styles.sectionHeading}>
                        {t('labour.newCategory', { defaultValue: 'New category' })}
                      </Text>
                      <Text style={styles.sectionSubheading}>
                        Define designation for wage rates & work logging
                      </Text>
                    </View>
                  </View>
                  <View style={styles.headerBadge}>
                    <Sparkles size={11} color="#0D8A58" />
                    <Text style={styles.headerBadgeText}>Role Master</Text>
                  </View>
                </View>

                {/* Category Name Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>CATEGORY NAME *</Text>
                  <View style={styles.textInputRow}>
                    <HardHat size={16} color="#0D8A58" style={styles.inputLeftIcon} />
                    <TextInput
                      style={styles.textInput}
                      placeholder="e.g. Mistry, Loader, Clay Moulder, Driver..."
                      placeholderTextColor="#94A3B8"
                      value={name}
                      onChangeText={setName}
                    />
                    {name ? (
                      <Pressable onPress={() => setName('')} hitSlop={8}>
                        <X size={14} color="#94A3B8" />
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                {/* Quick Role Presets / Suggestions */}
                <View style={styles.suggestionsSection}>
                  <View style={styles.suggestionsHeader}>
                    <Tag size={12} color="#64748B" />
                    <Text style={styles.suggestionsLabel}>Quick Suggestions:</Text>
                  </View>
                  <View style={styles.suggestionsWrap}>
                    {SUGGESTED_ROLES.map((role) => {
                      const isAlreadyAdded = categories.some(
                        (c) => c.name.toLowerCase() === role.toLowerCase()
                      );
                      const isSelected = name.toLowerCase() === role.toLowerCase();
                      return (
                        <PressableMotion
                          key={role}
                          scaleOnPress={0.92}
                          onPress={() => setName(role)}
                          style={[
                            styles.suggestionChip,
                            isSelected && styles.suggestionChipActive,
                            isAlreadyAdded && styles.suggestionChipExisting,
                          ]}
                        >
                          <Text
                            style={[
                              styles.suggestionChipText,
                              isSelected && styles.suggestionChipTextActive,
                              isAlreadyAdded && styles.suggestionChipTextExisting,
                            ]}
                          >
                            {isAlreadyAdded ? `✓ ${role}` : `+ ${role}`}
                          </Text>
                        </PressableMotion>
                      );
                    })}
                  </View>
                </View>

                {/* Description Input (Optional) */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>DESCRIPTION / ROLE NOTES (OPTIONAL)</Text>
                  <View style={[styles.textInputRow, styles.descriptionInputRow]}>
                    <AlignLeft size={16} color="#94A3B8" style={[styles.inputLeftIcon, { marginTop: 2 }]} />
                    <TextInput
                      style={[styles.textInput, styles.descriptionInput]}
                      placeholder="Brief role responsibilities or default rate notes..."
                      placeholderTextColor="#94A3B8"
                      value={description}
                      onChangeText={setDescription}
                      multiline
                      numberOfLines={2}
                    />
                  </View>
                </View>

                {/* Add CTA */}
                <PressableMotion
                  scaleOnPress={0.96}
                  onPress={() => void add()}
                  disabled={busy || !isFormValid}
                  style={[
                    styles.addButton,
                    (!isFormValid || busy) && styles.buttonDisabled,
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <IconPlus size={18} color="#FFFFFF" />
                      <Text style={styles.addButtonText}>
                        {t('labour.addCategory', { defaultValue: 'Add category' })}
                      </Text>
                    </>
                  )}
                </PressableMotion>
              </View>
            </MotionView>

            {/* 3. Existing Categories List */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={styles.listSectionHeader}>
                <View style={styles.listHeaderRow}>
                  <View style={styles.listHeaderLeft}>
                    <Text style={styles.listHeading}>
                      {t('labour.activeCategories', { defaultValue: 'Active Work Categories' })}
                    </Text>
                    <View style={styles.countBadge}>
                      <Text style={styles.countBadgeText}>{categories.length}</Text>
                    </View>
                  </View>
                </View>

                {/* Search Bar if > 2 categories */}
                {categories.length > 2 ? (
                  <View style={styles.searchBarWrapper}>
                    <Search size={14} color="#94A3B8" />
                    <TextInput
                      style={styles.searchBarInput}
                      placeholder="Search active designations..."
                      placeholderTextColor="#94A3B8"
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                    />
                    {searchQuery ? (
                      <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                        <X size={14} color="#94A3B8" />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>

              <View style={styles.categoriesList}>
                {filteredCategories.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <View style={styles.emptyIconCircle}>
                      <IconHardHat size={28} color="#94A3B8" />
                    </View>
                    <Text style={styles.emptyTitle}>
                      {searchQuery
                        ? `No category matching "${searchQuery}"`
                        : 'No work categories created yet'}
                    </Text>
                    <Text style={styles.emptySubtext}>
                      {searchQuery
                        ? 'Try searching with another keyword'
                        : 'Use the form above to add your first work designation.'}
                    </Text>
                  </View>
                ) : (
                  filteredCategories.map((c, index) => (
                    <PressableMotion
                      key={c.id}
                      scaleOnPress={0.99}
                      style={styles.categoryCard}
                    >
                      <View style={styles.categoryIconBox}>
                        <IconHardHat size={18} color="#0D8A58" />
                      </View>
                      <View style={styles.categoryInfoCol}>
                        <View style={styles.categoryNameRow}>
                          <Text style={styles.categoryName}>{c.name}</Text>
                        </View>
                        {c.description ? (
                          <Text style={styles.categoryDesc} numberOfLines={2}>
                            {c.description}
                          </Text>
                        ) : (
                          <Text style={styles.categoryDefaultSubtext}>
                            Designation #{index + 1}
                          </Text>
                        )}
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          c.status === 'ACTIVE'
                            ? styles.statusPillActive
                            : styles.statusPillInactive,
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            c.status === 'ACTIVE' ? styles.statusDotActive : styles.statusDotInactive,
                          ]}
                        />
                        <Text
                          style={[
                            styles.statusPillText,
                            c.status === 'ACTIVE'
                              ? styles.statusPillTextActive
                              : styles.statusPillTextInactive,
                          ]}
                        >
                          {c.status}
                        </Text>
                      </View>
                    </PressableMotion>
                  ))
                )}
              </View>
            </MotionView>

            <View style={styles.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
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

  /* Feedback Banner */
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
    color: '#0D8A58',
  },

  /* Add Category Section Card */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  cardHeaderIconTile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  sectionHeading: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sectionSubheading: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  headerBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0D8A58',
  },

  /* Inputs */
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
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
  textInput: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
    paddingVertical: 0,
  },
  descriptionInputRow: {
    height: 'auto',
    alignItems: 'flex-start',
    paddingVertical: 8,
  },
  descriptionInput: {
    minHeight: 40,
    textAlignVertical: 'top',
  },

  /* Suggestions */
  suggestionsSection: {
    gap: 6,
    marginTop: 2,
  },
  suggestionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  suggestionsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestionChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  suggestionChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#0D8A58',
  },
  suggestionChipExisting: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.75,
  },
  suggestionChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  suggestionChipTextActive: {
    color: '#0D8A58',
    fontWeight: '700',
  },
  suggestionChipTextExisting: {
    color: '#64748B',
  },

  /* Add Button */
  addButton: {
    backgroundColor: '#0D8A58',
    borderRadius: 13,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  addButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },

  /* List Section */
  listSectionHeader: {
    gap: 8,
    marginBottom: 4,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  listHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  countBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  countBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
    paddingVertical: 0,
  },

  /* Categories List */
  categoriesList: {
    gap: 8,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  categoryIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryInfoCol: {
    flex: 1,
  },
  categoryNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    textTransform: 'capitalize',
  },
  categoryDesc: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  categoryDefaultSubtext: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
  statusPillActive: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  statusPillInactive: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusDotActive: {
    backgroundColor: '#0D8A58',
  },
  statusDotInactive: {
    backgroundColor: '#94A3B8',
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusPillTextActive: {
    color: '#0D8A58',
  },
  statusPillTextInactive: {
    color: '#64748B',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  emptySubtext: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
  },

  bottomSpacer: {
    height: 24,
  },
});
