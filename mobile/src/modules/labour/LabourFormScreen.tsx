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
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconHardHat,
  IconIndianRupee,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { labourApi } from './api';
import { useLabourOptions } from './useLabourOptions';

const RATE_PRESETS = [400, 500, 600, 800, 1000];

export function LabourFormScreen() {
  const { t } = useTranslation();
  const mode = useAuthAccessStore((s) => s.mode);
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const { categories } = useLabourOptions();

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [category, setCategory] = useState('');
  const [rate, setRate] = useState('');
  const [opening, setOpening] = useState('0');
  const [address, setAddress] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (mode !== 'OPERATIONAL') {
      setMsg(
        t('labour.onlineRequired', {
          defaultValue: 'Connect to the internet to register a new labourer.',
        })
      );
      return;
    }

    if (!plantId || !name.trim() || Number(rate || 0) < 0 || Number(opening || 0) < 0) {
      setMsg(
        t('labour.validation', {
          defaultValue: 'Enter valid labour details and non-negative amounts.',
        })
      );
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      await labourApi.create({
        plantId,
        name: name.trim(),
        ...(mobile.trim() ? { mobile: mobile.trim() } : {}),
        ...(category ? { defaultCategoryId: category } : {}),
        ...(rate ? { defaultDailyRate: Number(rate) } : {}),
        openingBalance: Number(opening || 0),
        ...(address.trim() ? { address: address.trim() } : {}),
      });

      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);

      router.back();
    } catch {
      setMsg(
        t('labour.saveFailed', {
          defaultValue: 'Labourer could not be saved.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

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
            {/* Feedback Message */}
            {msg ? (
              <MotionView delay={0} duration={200} translateY={-4}>
                <View style={styles.errorBanner}>
                  <IconShieldAlert size={18} color="#DC2626" />
                  <Text style={styles.errorText}>{msg}</Text>
                </View>
              </MotionView>
            ) : null}

            {/* 2. Personal Information Card */}
            <MotionView delay={20} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>Worker Information</Text>

                {/* Name */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.name', { defaultValue: 'Full Name' }).toUpperCase()} *
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Ramesh Kumar"
                    placeholderTextColor="#94A3B8"
                    value={name}
                    onChangeText={setName}
                  />
                </View>

                {/* Mobile */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.mobile', { defaultValue: 'Mobile Number' }).toUpperCase()}
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="10-digit mobile number"
                    placeholderTextColor="#94A3B8"
                    value={mobile}
                    onChangeText={setMobile}
                    keyboardType="phone-pad"
                  />
                </View>

                {/* Address */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.address', { defaultValue: 'Address / Village' }).toUpperCase()}
                  </Text>
                  <TextInput
                    style={[styles.textInput, styles.multilineInput]}
                    placeholder="Village, Tehsil, District..."
                    placeholderTextColor="#94A3B8"
                    value={address}
                    onChangeText={setAddress}
                    multiline
                    numberOfLines={2}
                  />
                </View>
              </View>
            </MotionView>

            {/* 3. Wage & Category Defaults Card */}
            <MotionView delay={40} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionHeading}>Wage & Role Structure</Text>

                {/* Category Chips */}
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {t('labour.defaultCategory', { defaultValue: 'Default Work Category' }).toUpperCase()}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipsScroll}
                  >
                    {categories.map((c) => {
                      const isSelected = category === c.id;
                      return (
                        <PressableMotion
                          key={c.id}
                          scaleOnPress={0.94}
                          onPress={() => setCategory(isSelected ? '' : c.id)}
                          style={[
                            styles.categoryChip,
                            isSelected && styles.categoryChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.categoryChipText,
                              isSelected && styles.categoryChipTextActive,
                            ]}
                          >
                            {c.name}
                          </Text>
                        </PressableMotion>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Daily Rate */}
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
                    {RATE_PRESETS.map((val) => (
                      <PressableMotion
                        key={val}
                        scaleOnPress={0.92}
                        onPress={() => setRate(String(val))}
                        style={styles.ratePresetChip}
                      >
                        <Text style={styles.ratePresetChipText}>
                          {formatCurrencyINR(val, locale)}
                        </Text>
                      </PressableMotion>
                    ))}
                  </View>
                </View>

                {/* Opening Balance */}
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
                    Enter any prior unpaid dues or advances carried over.
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* 4. Save Button */}
            <MotionView delay={60} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => void save()}
                disabled={busy}
                style={[styles.saveButton, busy && styles.saveButtonDisabled]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <IconCheck size={20} color="#FFFFFF" />
                    <Text style={styles.saveButtonText}>
                      {t('common.save', { defaultValue: 'Register Labourer' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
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

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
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
    marginBottom: 4,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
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
  multilineInput: {
    minHeight: 64,
    textAlignVertical: 'top',
  },

  chipsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  categoryChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  categoryChipActive: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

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
    fontSize: 18,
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ratePresetChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  helperText: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },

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
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 20,
  },
});
