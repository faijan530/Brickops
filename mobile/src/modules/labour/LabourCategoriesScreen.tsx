import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconHardHat,
  IconPlus,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { labourApi } from './api';
import { useLabourOptions } from './useLabourOptions';

export function LabourCategoriesScreen() {
  const { t } = useTranslation();
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();

  const { categories } = useLabourOptions();

  const [name, setName] = useState('');
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (mode !== 'OPERATIONAL') {
      setMsg({
        text: t('labour.categoryOnline', {
          defaultValue: 'Connect to the internet to add new categories.',
        }),
        type: 'error',
      });
      return;
    }

    if (name.trim().length < 2) {
      setMsg({
        text: 'Please enter a valid category name (min 2 characters).',
        type: 'error',
      });
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      await labourApi.createCategory(name.trim());
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour', 'categories'] }),
        qc.invalidateQueries({ queryKey: ['labour'] }),
      ]);
      setMsg({
        text: `Category "${name.trim()}" added successfully.`,
        type: 'success',
      });
      setName('');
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

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('labour.categories', { defaultValue: 'Work Categories' })}
          subtitle="Manage worker designations & job roles"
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

            {/* 2. Add New Category Card */}
            <MotionView delay={20} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>
                  {t('labour.newCategory', { defaultValue: 'New Category' })}
                </Text>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>CATEGORY NAME *</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Mistry, Loader, Clay Moulder, Driver..."
                    placeholderTextColor="#94A3B8"
                    value={name}
                    onChangeText={setName}
                  />
                </View>

                <PressableMotion
                  scaleOnPress={0.96}
                  onPress={() => void add()}
                  disabled={busy}
                  style={[styles.addButton, busy && styles.buttonDisabled]}
                >
                  {busy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <IconPlus size={18} color="#FFFFFF" />
                      <Text style={styles.addButtonText}>
                        {t('labour.addCategory', { defaultValue: 'Add Category' })}
                      </Text>
                    </>
                  )}
                </PressableMotion>
              </View>
            </MotionView>

            {/* 3. Existing Categories List */}
            <MotionView delay={40} duration={240} translateY={4}>
              <View style={styles.listHeaderRow}>
                <Text style={styles.listHeading}>Active Work Categories</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{categories.length}</Text>
                </View>
              </View>

              <View style={styles.categoriesList}>
                {categories.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <IconHardHat size={32} color="#94A3B8" />
                    <Text style={styles.emptyText}>No work categories found.</Text>
                  </View>
                ) : (
                  categories.map((c) => (
                    <View key={c.id} style={styles.categoryCard}>
                      <View style={styles.categoryIconBox}>
                        <IconHardHat size={18} color="#0D8A58" />
                      </View>
                      <View style={styles.categoryInfoCol}>
                        <Text style={styles.categoryName}>{c.name}</Text>
                        {c.description ? (
                          <Text style={styles.categoryDesc}>{c.description}</Text>
                        ) : null}
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          c.status === 'ACTIVE'
                            ? styles.statusPillActive
                            : styles.statusPillInactive,
                        ]}
                      >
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
                    </View>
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
    paddingBottom: 32,
    gap: 14,
  },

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

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeading: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
  },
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

  addButton: {
    backgroundColor: '#0D8A58',
    borderRadius: 12,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 2,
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
    padding: 12,
    gap: 12,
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
  categoryName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  categoryDesc: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillActive: {
    backgroundColor: '#ECFDF5',
  },
  statusPillInactive: {
    backgroundColor: '#F1F5F9',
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

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500',
  },

  bottomSpacer: {
    height: 20,
  },
});
