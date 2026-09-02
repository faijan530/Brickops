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
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PressableMotion } from '@/design-system/motion';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { customersApi } from './api';
import { GST_STATE_CODES, isGstinStateConsistent, isValidGstin, isValidIndianMobile } from './model';

type FormState = {
  name: string;
  mobile: string;
  gstin: string;
  state: string;
  district: string;
  address: string;
  creditLimit: string;
  notes: string;
  openingAmount: string;
  openingType: 'CUSTOMER_OWES' | 'ADVANCE';
};

const EMPTY: FormState = {
  name: '',
  mobile: '',
  gstin: '',
  state: '',
  district: '',
  address: '',
  creditLimit: '',
  notes: '',
  openingAmount: '',
  openingType: 'CUSTOMER_OWES',
};

const STATES = Object.entries(GST_STATE_CODES)
  .map(([name, code]) => ({ name: name.replace(/\b\w/g, (c) => c.toUpperCase()), code }))
  .sort((a, b) => a.code.localeCompare(b.code));

export function GstCustomerFormScreen({ edit = false }: { edit?: boolean }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<FormState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [stateModal, setStateModal] = useState(false);
  const [stateSearch, setStateSearch] = useState('');

  const existing = useQuery({
    queryKey: ['customers', 'detail', id, 'gst-v2'],
    queryFn: () => customersApi.get(id!),
    enabled: Boolean(edit && id && mode === 'OPERATIONAL'),
    staleTime: 0,
  });

  const baseForm = useMemo<FormState>(() => {
    const c = existing.data;
    if (!edit || !c) return EMPTY;
    return {
      name: c.name ?? '',
      mobile: c.mobile ?? '',
      gstin: c.gstin ?? '',
      state: c.state ?? '',
      district: c.district ?? '',
      address: c.address ?? '',
      creditLimit: c.creditLimit ? String(c.creditLimit) : '',
      notes: c.notes ?? '',
      openingAmount: '',
      openingType: 'CUSTOMER_OWES',
    };
  }, [edit, existing.data]);
  const form = draft ?? baseForm;

  const patch = (updates: Partial<FormState>) => {
    setDraft((current) => ({ ...(current ?? baseForm), ...updates }));
    setMessage(null);
  };

  const gstinStateCode = form.gstin.trim().slice(0, 2);
  const selectedState = useMemo(() => {
    const exact = STATES.find((row) => row.name.toLowerCase() === form.state.trim().toLowerCase());
    if (exact) return exact;
    return form.state ? { name: form.state, code: '' } : null;
  }, [form.state]);

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    if (!q) return STATES;
    return STATES.filter(
      (row) => row.name.toLowerCase().includes(q) || row.code.toLowerCase().includes(q)
    );
  }, [stateSearch]);

  const save = async () => {
    setMessage(null);
    if (mode !== 'OPERATIONAL') {
      return setMessage({
        type: 'error',
        text: 'Internet connection is required to add or update a customer.',
      });
    }
    if (form.name.trim().length < 2) {
      return setMessage({ type: 'error', text: 'Please enter the customer or business name.' });
    }
    if (!isValidIndianMobile(form.mobile.trim())) {
      return setMessage({ type: 'error', text: 'Please enter a valid 10-digit mobile number.' });
    }

    const gstin = form.gstin.trim().toUpperCase();
    if (gstin && !isValidGstin(gstin)) {
      return setMessage({
        type: 'error',
        text: 'GSTIN looks incorrect. Enter the 15-character GSTIN exactly as shown on the GST certificate.',
      });
    }
    if (gstin && !form.state.trim()) {
      return setMessage({
        type: 'error',
        text: 'Please select the customer state when entering a GSTIN.',
      });
    }
    if (gstin && form.state.trim() && !isGstinStateConsistent(gstin, form.state.trim())) {
      return setMessage({
        type: 'error',
        text: 'This GSTIN does not match the selected state. Check the GSTIN or choose the correct state.',
      });
    }

    const creditLimit = form.creditLimit.trim() === '' ? null : Number(form.creditLimit);
    if (creditLimit !== null && (!Number.isFinite(creditLimit) || creditLimit < 0)) {
      return setMessage({
        type: 'error',
        text: 'Credit limit cannot be negative. Enter a valid amount or leave it blank.',
      });
    }
    const opening = Number(form.openingAmount || 0);
    if (!edit && (!Number.isFinite(opening) || opening < 0)) {
      return setMessage({ type: 'error', text: 'Opening balance cannot be negative.' });
    }

    setBusy(true);
    try {
      const key = Crypto.randomUUID();
      if (edit && id) {
        await customersApi.update(id, {
          name: form.name.trim(),
          mobile: form.mobile.trim() || null,
          gstin: gstin || null,
          state: form.state.trim() || null,
          district: form.district.trim() || null,
          address: form.address.trim() || null,
          creditLimit: creditLimit === null ? null : String(creditLimit),
          notes: form.notes.trim() || null,
          idempotencyKey: key,
        });
      } else {
        await customersApi.create({
          name: form.name.trim(),
          idempotencyKey: key,
          ...(form.mobile.trim() ? { mobile: form.mobile.trim() } : {}),
          ...(gstin ? { gstin } : {}),
          ...(form.state.trim() ? { state: form.state.trim() } : {}),
          ...(form.district.trim() ? { district: form.district.trim() } : {}),
          ...(form.address.trim() ? { address: form.address.trim() } : {}),
          ...(creditLimit !== null ? { creditLimit } : {}),
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
          ...(opening > 0
            ? {
                openingBalance: {
                  amount: opening,
                  balanceType: form.openingType,
                  asOfDate: new Date().toISOString(),
                },
              }
            : {}),
        });
      }
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: ['sales', 'customers'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);
      setMessage({ type: 'success', text: edit ? 'Customer updated.' : 'Customer added.' });
      setTimeout(() => router.back(), 200);
    } catch (error: any) {
      setMessage({
        type: 'error',
        text:
          error?.userMessage ??
          error?.message ??
          "We couldn't save this customer. Please check the details and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  if (edit && existing.isLoading) {
    return (
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        <BrickScreenHeader title="Edit Customer" subtitle="Loading customer details…" showBack />
        <View style={s.loadingBox}>
          <ActivityIndicator color="#047857" size="large" />
          <Text style={s.loadingText}>Loading customer profile…</Text>
        </View>
      </Screen>
    );
  }

  if (edit && existing.isError) {
    return (
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        <BrickScreenHeader title="Edit Customer" showBack />
        <View style={{ padding: 16 }}>
          <Banner
            text={
              (existing.error as any)?.userMessage ??
              (existing.error as any)?.message ??
              'Customer could not be loaded.'
            }
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
      <BrickScreenHeader
        title={edit ? 'Edit Customer' : 'Add Customer'}
        subtitle="Customer state is used automatically for GST place-of-supply calculation."
        showBack
        delay={0}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={s.keyboardContainer}
      >
        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Card 1: Customer Details */}
          <View style={s.sectionCard}>
            <View style={s.sectionHeader}>
              <View style={s.sectionIconTile}>
                <Users size={18} color="#047857" strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>1. Customer Details</Text>
                <Text style={s.sectionSub}>Business name, mobile contact & tax identifiers</Text>
              </View>
            </View>

            <Field
              label="Customer / Business Name *"
              value={form.name}
              onChangeText={(value) => patch({ name: value })}
              placeholder="e.g. Ramesh Traders"
            />
            <Field
              label="Mobile Number (Optional)"
              value={form.mobile}
              onChangeText={(value) => patch({ mobile: value.replace(/\D/g, '').slice(0, 10) })}
              keyboardType="phone-pad"
              placeholder="10-digit mobile number"
            />
            <Field
              label="GSTIN (Optional)"
              value={form.gstin}
              onChangeText={(value) => patch({ gstin: value.toUpperCase().slice(0, 15) })}
              autoCapitalize="characters"
              placeholder="15-character GSTIN"
            />

            {form.gstin.trim() ? (
              <View style={s.infoNotice}>
                <ShieldCheck size={14} color="#047857" />
                <Text style={s.infoNoticeText}>
                  GSTIN State Code: <Text style={s.bold}>{gstinStateCode || '-'}</Text>. Ensure the same
                  state is selected below.
                </Text>
              </View>
            ) : (
              <Text style={s.fieldHelper}>
                Leave GSTIN blank for an unregistered/B2C customer. A state can still be saved for GST billing.
              </Text>
            )}
          </View>

          {/* Card 2: Address & State */}
          <View style={s.sectionCard}>
            <View style={s.sectionHeader}>
              <View style={s.sectionIconTile}>
                <MapPin size={18} color="#047857" strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>2. Address & Place of Supply</Text>
                <Text style={s.sectionSub}>State jurisdiction for GST rate & delivery destination</Text>
              </View>
            </View>

            <View style={s.field}>
              <Text style={s.fieldLabel}>
                State {form.gstin ? '(Required with GSTIN)' : '(Recommended for GST billing)'}
              </Text>
              <PressableMotion
                scaleOnPress={0.98}
                style={[
                  s.dropdownTriggerCard,
                  selectedState ? s.dropdownTriggerCardActive : s.dropdownTriggerCardEmpty,
                ]}
                onPress={() => {
                  setStateSearch('');
                  setStateModal(true);
                }}
              >
                <View style={s.dropdownTriggerLeft}>
                  <View
                    style={[
                      s.dropdownIconTile,
                      selectedState && s.dropdownIconTileActive,
                    ]}
                  >
                    <Building2 size={16} color="#047857" strokeWidth={2.2} />
                  </View>
                  <View style={s.dropdownTextCol}>
                    <Text
                      style={selectedState ? s.dropdownSelectedTitle : s.dropdownPlaceholderTitle}
                    >
                      {selectedState
                        ? `${selectedState.code ? `${selectedState.code} — ` : ''}${selectedState.name}`
                        : 'Select state'}
                    </Text>
                    <Text style={s.dropdownSelectedSub}>
                      {selectedState ? 'Place of supply state' : 'Tap to choose customer state'}
                    </Text>
                  </View>
                </View>
                <View style={s.dropdownChevronPill}>
                  <ChevronDown size={15} color="#64748B" strokeWidth={2.2} />
                </View>
              </PressableMotion>
            </View>

            <Field
              label="District (Optional)"
              value={form.district}
              onChangeText={(value) => patch({ district: value })}
              placeholder="e.g. Singrauli"
            />
            <Field
              label="Billing / Delivery Address (Optional)"
              value={form.address}
              onChangeText={(value) => patch({ address: value })}
              placeholder="Village, post, district, landmark…"
              multiline
            />
          </View>

          {/* Card 3: Credit & Notes */}
          <View style={s.sectionCard}>
            <View style={s.sectionHeader}>
              <View style={s.sectionIconTile}>
                <CreditCard size={18} color="#047857" strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>3. Credit Limits & Remarks</Text>
                <Text style={s.sectionSub}>Maximum credit exposure & customer preferences</Text>
              </View>
            </View>

            <Field
              label="Credit Limit (Optional)"
              value={form.creditLimit}
              onChangeText={(value) => patch({ creditLimit: value })}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
            <Field
              label="Notes (Optional)"
              value={form.notes}
              onChangeText={(value) => patch({ notes: value })}
              placeholder="Contact person, delivery preference, remarks…"
              multiline
            />
          </View>

          {/* Card 4: Opening Balance (Only on Create) */}
          {!edit && (
            <View style={s.sectionCard}>
              <View style={s.sectionHeader}>
                <View style={s.sectionIconTile}>
                  <Wallet size={18} color="#047857" strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.sectionTitle}>4. Opening Balance (Optional)</Text>
                  <Text style={s.sectionSub}>Pre-existing ledger balance before BrickOps</Text>
                </View>
              </View>

              <Field
                label="Opening Amount (₹)"
                value={form.openingAmount}
                onChangeText={(value) => patch({ openingAmount: value })}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />

              <Text style={s.fieldLabel}>Balance Type</Text>
              <View style={s.tabContainer}>
                <PressableMotion
                  scaleOnPress={0.97}
                  style={[s.tabButton, form.openingType === 'CUSTOMER_OWES' && s.tabButtonActive]}
                  onPress={() => patch({ openingType: 'CUSTOMER_OWES' })}
                >
                  <Text
                    style={[
                      s.tabButtonText,
                      form.openingType === 'CUSTOMER_OWES' && s.tabButtonTextActive,
                    ]}
                  >
                    Customer Owes Us
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.97}
                  style={[s.tabButton, form.openingType === 'ADVANCE' && s.tabButtonActive]}
                  onPress={() => patch({ openingType: 'ADVANCE' })}
                >
                  <Text
                    style={[
                      s.tabButtonText,
                      form.openingType === 'ADVANCE' && s.tabButtonTextActive,
                    ]}
                  >
                    Customer Advance
                  </Text>
                </PressableMotion>
              </View>
            </View>
          )}

          {message && <Banner text={message.text} success={message.type === 'success'} />}

          {/* Submit Primary CTA Button with generous bottom padding */}
          <PressableMotion
            scaleOnPress={0.98}
            style={[s.submitBtn, busy && s.disabled]}
            onPress={save}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <View style={s.submitBtnContent}>
                <CheckCircle2 size={20} color="#FFFFFF" />
                <Text style={s.submitBtnText}>{edit ? 'Save Changes' : 'Save Customer'}</Text>
              </View>
            )}
          </PressableMotion>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* State Selector Modal */}
      <Modal
        visible={stateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setStateModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.backdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setStateModal(false)} />
          <View style={s.sheet}>
            <View style={s.sheetHandle} />
            <View style={s.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={s.modalIconTile}>
                  <Building2 size={16} color="#047857" strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.modalTitle}>Select State</Text>
                  <Text style={s.modalSub}>Place of supply jurisdiction & GST code</Text>
                </View>
              </View>
              <Pressable onPress={() => setStateModal(false)} hitSlop={8}>
                <X size={20} color="#64748B" />
              </Pressable>
            </View>

            <View style={s.searchBox}>
              <Search size={16} color="#94A3B8" />
              <TextInput
                style={s.searchInput}
                value={stateSearch}
                onChangeText={setStateSearch}
                placeholder="Search state by name or code..."
                placeholderTextColor="#94A3B8"
              />
            </View>

            <ScrollView style={s.modalScroll} keyboardShouldPersistTaps="handled">
              {filteredStates.map((state) => {
                const isSelected = form.state.toLowerCase() === state.name.toLowerCase();
                return (
                  <PressableMotion
                    key={state.code}
                    scaleOnPress={0.98}
                    style={[s.stateRow, isSelected && s.stateRowActive]}
                    onPress={() => {
                      patch({ state: state.name });
                      setStateModal(false);
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <View style={[s.stateCodeBadge, isSelected && s.stateCodeBadgeActive]}>
                        <Text style={[s.stateCodeText, isSelected && s.stateCodeTextActive]}>
                          {state.code}
                        </Text>
                      </View>
                      <Text style={[s.stateText, isSelected && s.stateTextActive]}>
                        {state.name}
                      </Text>
                    </View>
                    {isSelected && (
                      <View style={s.checkCircle}>
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'phone-pad' | 'decimal-pad';
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}) {
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{props.label}</Text>
      <TextInput
        style={[s.input, props.multiline && s.textarea]}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={props.keyboardType ?? 'default'}
        multiline={props.multiline}
        autoCapitalize={props.autoCapitalize}
      />
    </View>
  );
}

function Banner({ text, success = false }: { text: string; success?: boolean }) {
  return (
    <View style={[s.banner, success ? s.bannerSuccess : s.bannerError]}>
      {success ? <CheckCircle2 size={16} color="#047857" /> : <AlertCircle size={16} color="#DC2626" />}
      <Text style={[s.bannerText, success ? s.bannerSuccessText : s.bannerErrorText]}>
        {text}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  screenSafeArea: { backgroundColor: '#C8EAD9' },
  screenContent: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1 },
  keyboardContainer: { flex: 1 },
  scrollView: { flex: 1, backgroundColor: '#F8F9FA' },
  scrollContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 84, gap: 14 },

  loadingBox: { padding: 40, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 13, color: '#64748B', fontWeight: '600' },

  /* Section Card */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E6E9EE',
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  sectionIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '700', color: '#0F172A', letterSpacing: -0.2 },
  sectionSub: { fontSize: 12, color: '#64748B', marginTop: 1 },

  /* Fields */
  field: { gap: 6 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155', letterSpacing: -0.1 },
  fieldHelper: { fontSize: 11.5, color: '#64748B', lineHeight: 16, marginTop: 2 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#0F172A',
    fontSize: 14.5,
    fontWeight: '600',
  },
  textarea: { minHeight: 80, textAlignVertical: 'top' },

  infoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 2,
  },
  infoNoticeText: { fontSize: 11.5, color: '#047857', flex: 1, lineHeight: 16 },
  bold: { fontWeight: '800' },

  /* Dropdown Trigger Cards */
  dropdownTriggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 11,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2.5,
    elevation: 1,
  },
  dropdownTriggerCardActive: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  dropdownTriggerCardEmpty: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dropdownIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownIconTileActive: {
    backgroundColor: '#DCFCE7',
  },
  dropdownTextCol: {
    flex: 1,
  },
  dropdownSelectedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  dropdownPlaceholderTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
  },
  dropdownSelectedSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  dropdownChevronPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  /* Tabs / Segments */
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabButtonTextActive: {
    color: '#047857',
    fontWeight: '800',
  },

  /* Primary Button */
  submitBtn: {
    minHeight: 52,
    backgroundColor: '#047857',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 6,
    marginBottom: 36,
  },
  submitBtnContent: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: -0.2 },
  disabled: { opacity: 0.55 },

  /* Banner */
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  bannerSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  bannerText: { fontSize: 12.5, lineHeight: 18, fontWeight: '600', flex: 1 },
  bannerErrorText: { color: '#B91C1C' },
  bannerSuccessText: { color: '#047857' },

  /* Modal Sheet */
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalIconTile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { color: '#0F172A', fontSize: 17, fontWeight: '900' },
  modalSub: { color: '#64748B', fontSize: 11 },
  modalScroll: { maxHeight: 420 },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    backgroundColor: '#F8FAFC',
  },
  searchInput: { flex: 1, color: '#0F172A', fontSize: 14 },

  stateRow: {
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 10,
  },
  stateRowActive: { backgroundColor: '#F0FDF4' },
  stateCodeBadge: {
    width: 30,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateCodeBadgeActive: { backgroundColor: '#DCFCE7' },
  stateCodeText: { fontSize: 12, fontWeight: '800', color: '#64748B' },
  stateCodeTextActive: { color: '#047857' },
  stateText: { fontSize: 14, color: '#0F172A', fontWeight: '600' },
  stateTextActive: { color: '#047857', fontWeight: '800' },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#047857',
    alignItems: 'center',
    justifyContent: 'center',
  },
});