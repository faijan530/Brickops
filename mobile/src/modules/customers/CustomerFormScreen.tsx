import React, { useEffect, useState } from 'react';
import * as Crypto from 'expo-crypto';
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
import { customersApi } from './api';
import { isValidGstin, isValidIndianMobile } from './model';

type FormState = {
  name: string;
  mobile: string;
  gstin: string;
  address: string;
  district: string;
  state: string;
  creditLimit: string;
  notes: string;
  openingAmount: string;
  openingType: 'CUSTOMER_OWES' | 'ADVANCE';
};

const INITIAL_FORM: FormState = {
  name: '',
  mobile: '',
  gstin: '',
  address: '',
  district: '',
  state: '',
  creditLimit: '',
  notes: '',
  openingAmount: '',
  openingType: 'CUSTOMER_OWES',
};

export function CustomerFormScreen({ edit = false }: { edit?: boolean }) {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();

  const existing = useQuery({
    queryKey: ['customers', 'detail', id],
    queryFn: () => customersApi.get(id!),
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
    const c = existing.data;
    if (!c) return;
    const timer = setTimeout(() => {
      setForm({
        name: c.name ?? '',
        mobile: c.mobile ?? '',
        gstin: c.gstin ?? '',
        address: c.address ?? '',
        district: c.district ?? '',
        state: c.state ?? '',
        creditLimit: c.creditLimit ? String(c.creditLimit) : '',
        notes: c.notes ?? '',
        openingAmount: '',
        openingType: 'CUSTOMER_OWES',
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [existing.data]);

  const save = async () => {
    if (mode !== 'OPERATIONAL') {
      setMsg({
        text: t('customers.onlineRequired', {
          defaultValue: 'Internet connection is required to modify customer records.',
        }),
        type: 'error',
      });
      return;
    }

    if (form.name.trim().length < 2) {
      setMsg({
        text: t('customers.nameRequired', { defaultValue: 'Please enter a valid customer name.' }),
        type: 'error',
      });
      return;
    }

    if (!isValidIndianMobile(form.mobile)) {
      setMsg({
        text: t('customers.invalidMobile', { defaultValue: 'Enter a valid 10-digit mobile number.' }),
        type: 'error',
      });
      return;
    }

    if (!isValidGstin(form.gstin)) {
      setMsg({
        text: t('customers.invalidGstin', { defaultValue: 'Enter a valid 15-character GSTIN or leave blank.' }),
        type: 'error',
      });
      return;
    }

    const credit = form.creditLimit.trim() === '' ? null : Number(form.creditLimit);
    if (credit !== null && (!Number.isFinite(credit) || credit < 0)) {
      setMsg({
        text: t('customers.invalidCredit', { defaultValue: 'Enter a valid non-negative credit limit.' }),
        type: 'error',
      });
      return;
    }

    const key = Crypto.randomUUID();
    setBusy(true);
    setMsg(null);

    try {
      if (edit && id) {
        await customersApi.update(id, {
          name: form.name.trim(),
          mobile: form.mobile.trim() || null,
          gstin: form.gstin.trim() ? form.gstin.trim().toUpperCase() : null,
          address: form.address.trim() || null,
          district: form.district.trim() || null,
          state: form.state.trim() || null,
          creditLimit: credit === null ? null : String(credit),
          notes: form.notes.trim() || null,
          idempotencyKey: key,
        });
      } else {
        await customersApi.create({
          name: form.name.trim(),
          ...(form.mobile.trim() ? { mobile: form.mobile.trim() } : {}),
          ...(form.gstin.trim() ? { gstin: form.gstin.trim().toUpperCase() } : {}),
          ...(form.address.trim() ? { address: form.address.trim() } : {}),
          ...(form.district.trim() ? { district: form.district.trim() } : {}),
          ...(form.state.trim() ? { state: form.state.trim() } : {}),
          ...(credit !== null ? { creditLimit: credit } : {}),
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
          idempotencyKey: key,
          ...(Number(form.openingAmount) > 0
            ? {
                openingBalance: {
                  amount: Number(form.openingAmount),
                  balanceType: form.openingType,
                  asOfDate: new Date().toISOString(),
                },
              }
            : {}),
        });
      }

      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);

      router.back();
    } catch {
      setMsg({
        text: t('customers.saveFailed', {
          defaultValue: 'Could not save customer. Please verify details and retry.',
        }),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Branded Header */}
        <BrickScreenHeader
          title={edit ? t('customers.edit', { defaultValue: 'Edit Customer' }) : t('customers.add', { defaultValue: 'Add Customer' })}
          subtitle={edit ? 'Update customer contact details and address' : 'Create a buyer record for billing and sales workflows'}
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            style={s.scrollView}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Section 1: Contact Information */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.formCard}>
                <Text style={s.cardSectionTitle}>Customer Details</Text>

                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>
                    Customer / Business Name <Text style={s.requiredStar}>*</Text>
                  </Text>
                  <TextInput
                    style={s.textInput}
                    placeholder="e.g. Ramesh Traders, Shivam Brickworks"
                    placeholderTextColor="#94A3B8"
                    value={form.name}
                    onChangeText={(v) => patch({ name: v })}
                    autoCapitalize="words"
                  />
                </View>

                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>Mobile Number (10 digits)</Text>
                  <View style={s.phoneInputRow}>
                    <Text style={s.phonePrefix}>+91</Text>
                    <TextInput
                      style={s.phoneInput}
                      placeholder="9876543210"
                      placeholderTextColor="#94A3B8"
                      value={form.mobile}
                      onChangeText={(v) => patch({ mobile: v.replace(/\D/g, '').slice(0, 10) })}
                      keyboardType="phone-pad"
                      maxLength={10}
                    />
                  </View>
                </View>

                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>GSTIN (Optional)</Text>
                  <TextInput
                    style={s.textInput}
                    placeholder="e.g. 22AAAAA0000A1Z5"
                    placeholderTextColor="#94A3B8"
                    value={form.gstin}
                    onChangeText={(v) => patch({ gstin: v.toUpperCase() })}
                    autoCapitalize="characters"
                    maxLength={15}
                  />
                </View>
              </View>
            </MotionView>

            {/* Section 2: Address & Location */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.formCard}>
                <Text style={s.cardSectionTitle}>Address & Location</Text>

                <View style={s.inputGroup}>
                  <Text style={s.inputLabel}>Billing / Delivery Address</Text>
                  <TextInput
                    style={[s.textInput, s.textArea]}
                    placeholder="Site location, street, landmark…"
                    placeholderTextColor="#94A3B8"
                    value={form.address}
                    onChangeText={(v) => patch({ address: v })}
                    multiline
                    numberOfLines={2}
                  />
                </View>

                <View style={s.twoColRow}>
                  <View style={[s.inputGroup, { flex: 1 }]}>
                    <Text style={s.inputLabel}>District</Text>
                    <TextInput
                      style={s.textInput}
                      placeholder="e.g. Bhopal"
                      placeholderTextColor="#94A3B8"
                      value={form.district}
                      onChangeText={(v) => patch({ district: v })}
                    />
                  </View>

                  <View style={[s.inputGroup, { flex: 1 }]}>
                    <Text style={s.inputLabel}>State</Text>
                    <TextInput
                      style={s.textInput}
                      placeholder="e.g. MP"
                      placeholderTextColor="#94A3B8"
                      value={form.state}
                      onChangeText={(v) => patch({ state: v })}
                    />
                  </View>
                </View>
              </View>
            </MotionView>

            {/* Section 3: Opening Balance (Create mode only) */}
            {!edit && (
              <MotionView delay={70} duration={240} translateY={4}>
                <View style={s.formCard}>
                  <View style={s.cardHeaderRow}>
                    <Text style={s.cardSectionTitle}>Opening Balance (Optional)</Text>
                    <View style={s.optionalPill}>
                      <Text style={s.optionalPillText}>Optional</Text>
                    </View>
                  </View>
                  <Text style={s.sectionSubtitle}>
                    Record previous ledger dues or advance held before using BrickOps.
                  </Text>

                  <View style={s.inputGroup}>
                    <Text style={s.inputLabel}>Opening Amount (₹)</Text>
                    <View style={s.currencyInputRow}>
                      <Text style={s.currencyPrefix}>₹</Text>
                      <TextInput
                        style={s.currencyInput}
                        placeholder="0.00"
                        placeholderTextColor="#94A3B8"
                        value={form.openingAmount}
                        onChangeText={(v) => patch({ openingAmount: v })}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>

                  <View style={s.inputGroup}>
                    <Text style={s.inputLabel}>Balance Type</Text>
                    <View style={s.openingTypeGrid}>
                      <PressableMotion
                        scaleOnPress={0.97}
                        style={[
                          s.typeCard,
                          form.openingType === 'CUSTOMER_OWES' && s.typeCardSelectedOwes,
                        ]}
                        onPress={() => patch({ openingType: 'CUSTOMER_OWES' })}
                      >
                        <View style={s.typeCardTop}>
                          <View
                            style={[
                              s.typeRadioCircle,
                              form.openingType === 'CUSTOMER_OWES' && s.typeRadioCircleSelectedOwes,
                            ]}
                          >
                            {form.openingType === 'CUSTOMER_OWES' && (
                              <View style={s.typeRadioInnerOwes} />
                            )}
                          </View>
                          <Text
                            style={[
                              s.typeCardTitle,
                              form.openingType === 'CUSTOMER_OWES' && s.typeCardTitleSelectedOwes,
                            ]}
                          >
                            Customer Owes Us (Receivable)
                          </Text>
                        </View>
                        <Text style={s.typeCardDesc}>
                          Existing dues the customer needs to pay
                        </Text>
                      </PressableMotion>

                      <PressableMotion
                        scaleOnPress={0.97}
                        style={[
                          s.typeCard,
                          form.openingType === 'ADVANCE' && s.typeCardSelectedAdvance,
                        ]}
                        onPress={() => patch({ openingType: 'ADVANCE' })}
                      >
                        <View style={s.typeCardTop}>
                          <View
                            style={[
                              s.typeRadioCircle,
                              form.openingType === 'ADVANCE' && s.typeRadioCircleSelectedAdvance,
                            ]}
                          >
                            {form.openingType === 'ADVANCE' && (
                              <View style={s.typeRadioInnerAdvance} />
                            )}
                          </View>
                          <Text
                            style={[
                              s.typeCardTitle,
                              form.openingType === 'ADVANCE' && s.typeCardTitleSelectedAdvance,
                            ]}
                          >
                            Customer Has Advance
                          </Text>
                        </View>
                        <Text style={s.typeCardDesc}>
                          Advance deposit already received from customer
                        </Text>
                      </PressableMotion>
                    </View>
                  </View>
                </View>
              </MotionView>
            )}

            {/* Section 4: Additional Notes */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.formCard}>
                <Text style={s.cardSectionTitle}>Notes & Remarks</Text>
                <TextInput
                  style={[s.textInput, s.textArea]}
                  placeholder="Special instructions, contact person, preferences…"
                  placeholderTextColor="#94A3B8"
                  value={form.notes}
                  onChangeText={(v) => patch({ notes: v })}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </MotionView>

            {/* Validation Message Banner */}
            {msg && (
              <View
                style={[
                  s.msgBanner,
                  msg.type === 'error' ? s.msgBannerError : s.msgBannerSuccess,
                ]}
              >
                {msg.type === 'error' ? (
                  <IconShieldAlert size={16} color="#DC2626" />
                ) : (
                  <IconCheck size={16} color="#0D8A58" />
                )}
                <Text
                  style={[
                    s.msgBannerText,
                    msg.type === 'error' ? s.msgTextError : s.msgTextSuccess,
                  ]}
                >
                  {msg.text}
                </Text>
              </View>
            )}

            {/* Primary Submit Button */}
            <View style={s.submitWrapper}>
              <PressableMotion
                scaleOnPress={0.97}
                style={[s.submitBtn, busy && s.submitBtnDisabled]}
                onPress={() => void save()}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.submitBtnText}>
                    {edit ? t('common.saveChanges', { defaultValue: 'Save Changes' }) : t('customers.addCustomer', { defaultValue: 'Save Customer' })}
                  </Text>
                )}
              </PressableMotion>
            </View>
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
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 40,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    gap: 12,
  },

  /* Form Cards */
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    gap: 12,
  },
  cardSectionTitle: {
    color: '#07152F',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 2,
  },

  /* Card Header Row & Subtitle */
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionalPill: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 6,
  },
  optionalPillText: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '700',
  },
  sectionSubtitle: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 16,
    marginTop: -4,
    marginBottom: 4,
  },

  /* Input Groups */
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    color: '#334155',
    fontSize: 12.5,
    fontWeight: '700',
  },
  requiredStar: {
    color: '#DC2626',
  },
  fieldHint: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 1,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#07152F',
    minHeight: 46,
  },
  textArea: {
    minHeight: 72,
    textAlignVertical: 'top',
  },

  /* Phone Input Row */
  phoneInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    overflow: 'hidden',
  },
  phonePrefix: {
    backgroundColor: '#E2E8F0',
    color: '#475569',
    fontSize: 13.5,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#07152F',
  },

  /* Currency Input Row */
  currencyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  currencyPrefix: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0D8A58',
    marginRight: 6,
  },
  currencyInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: '#07152F',
  },

  /* Two Column Row */
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },

  /* Opening Type Selector */
  openingTypeGrid: {
    gap: 8,
  },
  typeCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 4,
  },
  typeCardSelectedOwes: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  typeCardSelectedAdvance: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  typeCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  typeRadioCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  typeRadioCircleSelectedOwes: {
    borderColor: '#DC2626',
  },
  typeRadioCircleSelectedAdvance: {
    borderColor: '#0D8A58',
  },
  typeRadioInnerOwes: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
  },
  typeRadioInnerAdvance: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0D8A58',
  },
  typeCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  typeCardTitleSelectedOwes: {
    color: '#991B1B',
    fontWeight: '800',
  },
  typeCardTitleSelectedAdvance: {
    color: '#065F46',
    fontWeight: '800',
  },
  typeCardDesc: {
    fontSize: 11.5,
    color: '#64748B',
    paddingLeft: 24,
  },

  /* Feedback Message Banner */
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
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
  msgBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
  msgTextError: {
    color: '#B91C1C',
  },
  msgTextSuccess: {
    color: '#065F46',
  },

  /* Submit Button */
  submitWrapper: {
    marginTop: 6,
    marginBottom: 20,
  },
  submitBtn: {
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
});
