import React, { useEffect, useState } from 'react';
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
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheck,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { OptionChips } from '@/design-system/components/OptionChips';
import { vendorsApi } from './api';
import { isValidGstin, isValidIndianMobile } from './model';

type FormState = {
  name: string;
  mobile: string;
  gstin: string;
  address: string;
  district: string;
  state: string;
  notes: string;
  openingAmount: string;
  openingType: 'WE_OWE' | 'ADVANCE';
};

const INITIAL_FORM: FormState = {
  name: '',
  mobile: '',
  gstin: '',
  address: '',
  district: '',
  state: '',
  notes: '',
  openingAmount: '',
  openingType: 'WE_OWE',
};

export function VendorFormScreen({ edit = false }: { edit?: boolean }) {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();

  const existing = useQuery({
    queryKey: ['vendors', 'detail', id],
    queryFn: () => vendorsApi.get(id!),
    enabled: edit && Boolean(id) && mode === 'OPERATIONAL',
  });

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = (updates: Partial<FormState>) => {
    setForm((prev) => ({ ...prev, ...updates }));
    if (msg) setMsg(null);
  };

  useEffect(() => {
    const v = existing.data;
    if (!v) return;
    const timer = setTimeout(() => {
      setForm({
        name: v.name ?? '',
        mobile: v.mobile ?? '',
        gstin: v.gstin ?? '',
        address: v.address ?? '',
        district: v.district ?? '',
        state: v.state ?? '',
        notes: v.notes ?? '',
        openingAmount: '',
        openingType: 'WE_OWE',
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [existing.data]);

  const save = async () => {
    if (mode !== 'OPERATIONAL') {
      setMsg({
        text: t('vendors.onlineRequired', {
          defaultValue: 'Connect to the internet to change vendor master data.',
        }),
        type: 'error',
      });
      return;
    }

    const trimmedName = form.name.trim();
    if (trimmedName.length < 2) {
      setMsg({
        text: 'Please enter a valid vendor name (minimum 2 characters).',
        type: 'error',
      });
      return;
    }

    if (form.mobile && !isValidIndianMobile(form.mobile)) {
      setMsg({
        text: 'Please enter a valid 10-digit Indian mobile number.',
        type: 'error',
      });
      return;
    }

    if (form.gstin && !isValidGstin(form.gstin)) {
      setMsg({
        text: 'Please enter a valid 15-character GSTIN format.',
        type: 'error',
      });
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      if (edit && id) {
        await vendorsApi.update(id, {
          name: trimmedName,
          mobile: form.mobile || null,
          gstin: form.gstin ? form.gstin.toUpperCase() : null,
          address: form.address.trim() || null,
          district: form.district.trim() || null,
          state: form.state.trim() || null,
          notes: form.notes.trim() || null,
        });
      } else {
        const openingAmount = Number(form.openingAmount || 0);
        await vendorsApi.create({
          name: trimmedName,
          ...(form.mobile ? { mobile: form.mobile } : {}),
          ...(form.gstin ? { gstin: form.gstin.toUpperCase() } : {}),
          ...(form.address.trim() ? { address: form.address.trim() } : {}),
          ...(form.district.trim() ? { district: form.district.trim() } : {}),
          ...(form.state.trim() ? { state: form.state.trim() } : {}),
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
          ...(openingAmount > 0
            ? {
                openingBalance: {
                  amount: openingAmount,
                  balanceType: form.openingType,
                  asOfDate: new Date().toISOString(),
                },
              }
            : {}),
        });
      }

      await qc.invalidateQueries({ queryKey: ['vendors'] });
      router.back();
    } catch {
      setMsg({
        text: t('vendors.saveFailed', { defaultValue: 'Vendor could not be saved. Please retry.' }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={edit ? t('vendors.edit', { defaultValue: 'Edit Vendor' }) : t('vendors.add', { defaultValue: 'Add Vendor' })}
          subtitle={edit ? 'Update supplier details & master settings' : 'Register a new supplier / vendor profile'}
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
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

            {/* Section 1: Basic Information */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>Supplier Details</Text>

                {/* Vendor Name */}
                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>
                    {t('vendors.name', { defaultValue: 'Vendor Name' })}{' '}
                    <Text style={s.requiredAsterisk}>*</Text>
                  </Text>
                  <TextInput
                    style={s.textInput}
                    placeholder="e.g. Acme Bricks & Coal"
                    placeholderTextColor="#94A3B8"
                    value={form.name}
                    onChangeText={(v) => patch({ name: v })}
                    autoCapitalize="words"
                  />
                </View>

                {/* Mobile Number */}
                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>
                    {t('vendors.mobile', { defaultValue: 'Mobile Number' })}
                  </Text>
                  <TextInput
                    style={s.textInput}
                    placeholder="10-digit mobile (e.g. 9876543210)"
                    placeholderTextColor="#94A3B8"
                    value={form.mobile}
                    onChangeText={(v) => patch({ mobile: v.replace(/\D/g, '').slice(0, 10) })}
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                </View>

                {/* GSTIN */}
                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>GSTIN (Optional)</Text>
                  <TextInput
                    style={[s.textInput, s.capsInput]}
                    placeholder="e.g. 22AAAAA0000A1Z5"
                    placeholderTextColor="#94A3B8"
                    value={form.gstin}
                    onChangeText={(v) => patch({ gstin: v.toUpperCase().trim() })}
                    autoCapitalize="characters"
                    maxLength={15}
                  />
                </View>
              </View>
            </MotionView>

            {/* Section 2: Address & Location */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>Location & Address</Text>

                {/* Street Address */}
                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>
                    {t('vendors.address', { defaultValue: 'Street / Area Address' })}
                  </Text>
                  <TextInput
                    style={[s.textInput, s.multilineInput]}
                    placeholder="Full street address or landmark"
                    placeholderTextColor="#94A3B8"
                    value={form.address}
                    onChangeText={(v) => patch({ address: v })}
                    multiline
                    numberOfLines={2}
                  />
                </View>

                {/* District & State Row */}
                <View style={s.twoColRow}>
                  <View style={[s.inputGroup, s.twoColItem]}>
                    <Text style={s.inputLabel}>
                      {t('vendors.district', { defaultValue: 'District' })}
                    </Text>
                    <TextInput
                      style={s.textInput}
                      placeholder="e.g. Patna"
                      placeholderTextColor="#94A3B8"
                      value={form.district}
                      onChangeText={(v) => patch({ district: v })}
                    />
                  </View>

                  <View style={[s.inputGroup, s.twoColItem]}>
                    <Text style={s.inputLabel}>
                      {t('vendors.state', { defaultValue: 'State' })}
                    </Text>
                    <TextInput
                      style={s.textInput}
                      placeholder="e.g. Bihar"
                      placeholderTextColor="#94A3B8"
                      value={form.state}
                      onChangeText={(v) => patch({ state: v })}
                    />
                  </View>
                </View>
              </View>
            </MotionView>

            {/* Section 3: Opening Balance (Create Mode Only) */}
            {!edit && (
              <MotionView delay={70} duration={240} translateY={4}>
                <View style={s.sectionCard}>
                  <Text style={s.sectionTitle}>Opening Balance</Text>
                  <Text style={s.sectionSubtitle}>
                    Set initial payable due or advance credit if migrating existing ledger.
                  </Text>

                  {/* Opening Amount */}
                  <View style={s.inputGroup}>
                    <Text style={s.inputLabel}>
                      {t('vendors.openingAmount', { defaultValue: 'Opening Balance Amount (₹)' })}
                    </Text>
                    <TextInput
                      style={s.textInput}
                      placeholder="0.00"
                      placeholderTextColor="#94A3B8"
                      value={form.openingAmount}
                      onChangeText={(v) => patch({ openingAmount: v })}
                      keyboardType="decimal-pad"
                    />
                  </View>

                  {/* Opening Balance Type */}
                  {Number(form.openingAmount) > 0 && (
                    <View style={s.inputGroup}>
                      <OptionChips
                        label={t('vendors.openingType', { defaultValue: 'Balance Type' })}
                        options={[
                          {
                            id: 'WE_OWE',
                            label: t('vendors.weOwe', { defaultValue: 'We Owe Vendor (Payable)' }),
                          },
                          {
                            id: 'ADVANCE',
                            label: t('vendors.advance', { defaultValue: 'Vendor Advance (Deposit)' }),
                          },
                        ]}
                        value={form.openingType}
                        onChange={(v) => patch({ openingType: v as FormState['openingType'] })}
                      />
                      <Text style={s.balanceTypeHelp}>
                        {form.openingType === 'WE_OWE'
                          ? 'This amount will be added to Current Outstanding payable to vendor.'
                          : 'This amount will be recorded as available advance held with vendor.'}
                      </Text>
                    </View>
                  )}
                </View>
              </MotionView>
            )}

            {/* Section 4: Notes */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.sectionCard}>
                <Text style={s.sectionTitle}>Notes & Remarks</Text>
                <View style={s.inputGroup}>
                  <TextInput
                    style={[s.textInput, s.multilineInput]}
                    placeholder="Additional supplier terms, bank account or contact notes…"
                    placeholderTextColor="#94A3B8"
                    value={form.notes}
                    onChangeText={(v) => patch({ notes: v })}
                    multiline
                    numberOfLines={3}
                  />
                </View>
              </View>
            </MotionView>

            {/* Submit Button */}
            <MotionView delay={110} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.98}
                style={[s.submitBtn, busy && s.submitBtnDisabled]}
                onPress={() => void save()}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.submitBtnText}>
                    {edit
                      ? t('common.save', { defaultValue: 'Save Changes' })
                      : t('vendors.add', { defaultValue: 'Create Vendor' })}
                  </Text>
                )}
              </PressableMotion>
            </MotionView>

            <View style={s.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
    letterSpacing: -0.1,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  inputGroup: {
    marginTop: 12,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: '#0F172A',
  },
  capsInput: {
    letterSpacing: 1,
  },
  multilineInput: {
    height: 72,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  twoColItem: {
    flex: 1,
  },
  balanceTypeHelp: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 6,
    lineHeight: 16,
  },
  submitBtn: {
    backgroundColor: '#1E6E4E',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#1E6E4E',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.65,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  bottomSpacer: {
    height: 32,
  },
});
