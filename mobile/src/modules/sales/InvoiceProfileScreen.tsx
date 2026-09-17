import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, ChevronDown, Info, X } from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { PressableMotion } from '@/design-system/motion/BrickMotion';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { GST_STATE_CODES } from '@/modules/customers/model';
import { salesApi, type InvoiceProfilePayload } from './api';

type FormState = {
  businessName: string;
  legalName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  district: string;
  state: string;
  stateCode: string;
  postalCode: string;
  phone: string;
  email: string;
  invoiceTerms: string;
};

const EMPTY_FORM: FormState = {
  businessName: '',
  legalName: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  district: '',
  state: '',
  stateCode: '',
  postalCode: '',
  phone: '',
  email: '',
  invoiceTerms: '',
};

const STATE_OPTIONS = Object.entries(GST_STATE_CODES)
  .map(([name, code]) => ({ code, name: name.replace(/\b\w/g, (c) => c.toUpperCase()) }))
  .sort((a, b) => a.code.localeCompare(b.code));

function messageFromError(error: unknown) {
  const candidate = error as any;
  return (
    candidate?.userMessage ??
    candidate?.response?.data?.error?.userMessage ??
    candidate?.message ??
    'Unable to save invoice profile.'
  );
}

export function InvoiceProfileScreen() {
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();
  const online = mode !== 'OFFLINE_LAST_VERIFIED' && mode !== 'ANONYMOUS';
  const canManage = user?.role?.name === 'Owner' || user?.role?.name === 'Manager';

  const profileQuery = useQuery({
    queryKey: ['sales', 'invoice-profile', plantId],
    queryFn: () => salesApi.invoiceProfile(plantId!),
    enabled: Boolean(plantId && online && canManage),
    staleTime: 15_000,
    retry: 1,
  });

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [stateModalOpen, setStateModalOpen] = useState(false);
  const [stateSearch, setStateSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const row = profileQuery.data;
    if (!row) return;
    setForm({
      businessName: row.businessName ?? '',
      legalName: row.legalName ?? '',
      addressLine1: row.addressLine1 ?? '',
      addressLine2: row.addressLine2 ?? '',
      city: row.city ?? '',
      district: row.district ?? '',
      state: row.state ?? '',
      stateCode: row.stateCode ?? '',
      postalCode: row.postalCode ?? '',
      phone: row.phone ?? '',
      email: row.email ?? '',
      invoiceTerms: row.invoiceTerms ?? '',
    });
  }, [profileQuery.data]);

  const selectedState = useMemo(
    () => STATE_OPTIONS.find((row) => row.code === form.stateCode),
    [form.stateCode],
  );

  const filteredStates = useMemo(() => {
    const query = stateSearch.trim().toLowerCase();
    if (!query) return STATE_OPTIONS;
    return STATE_OPTIONS.filter(
      (row) => row.name.toLowerCase().includes(query) || row.code.includes(query),
    );
  }, [stateSearch]);

  const previewAddress = useMemo(
    () =>
      [form.addressLine1, form.addressLine2, form.city, form.district, form.state, form.postalCode]
        .map((value) => value.trim())
        .filter(Boolean)
        .join(', '),
    [form],
  );

  const patch = (field: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setMessage(null);
  };

  const save = async () => {
    setMessage(null);
    if (!plantId) return setMessage({ type: 'error', text: 'Select an active plant first.' });
    if (!canManage) return setMessage({ type: 'error', text: 'Only the Owner or Manager can change invoice profile details.' });
    if (!online) return setMessage({ type: 'error', text: 'Internet connection is required to change invoice profile details.' });
    if (!profileQuery.data) return setMessage({ type: 'error', text: 'Reload the invoice profile before saving.' });
    if (!form.businessName.trim()) return setMessage({ type: 'error', text: 'Business / trade name is required.' });
    if (!form.addressLine1.trim() || !form.city.trim() || !form.state.trim() || !form.stateCode) {
      return setMessage({ type: 'error', text: 'Complete the invoice address and select the state.' });
    }
    if (!/^\d{6}$/.test(form.postalCode.trim())) return setMessage({ type: 'error', text: 'PIN code must contain exactly 6 digits.' });
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return setMessage({ type: 'error', text: 'Enter a valid billing email address.' });
    }

    const payload: InvoiceProfilePayload = {
      plantId,
      businessName: form.businessName.trim(),
      legalName: form.legalName.trim() || null,
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2.trim() || null,
      city: form.city.trim(),
      district: form.district.trim() || null,
      state: form.state.trim(),
      stateCode: form.stateCode,
      postalCode: form.postalCode.trim(),
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      invoiceTerms: form.invoiceTerms.trim() || null,
    };

    setSaving(true);
    try {
      await salesApi.saveInvoiceProfile(payload);
      await qc.invalidateQueries({ queryKey: ['sales', 'invoice-profile', plantId] });
      const refreshed = await profileQuery.refetch();
      if (!refreshed.data) throw new Error('Saved, but the updated profile could not be reloaded. Refresh before making another change.');
      setMessage({
        type: 'success',
        text: 'Invoice profile saved. It will apply to new invoices only; existing invoices remain unchanged.',
      });
    } catch (error) {
      setMessage({ type: 'error', text: messageFromError(error) });
    } finally {
      setSaving(false);
    }
  };

  if (!canManage) {
    return <StateMessage title="Restricted setting" text="Only Owner or Manager accounts can change business details printed on future invoices." />;
  }
  if (!plantId) {
    return <StateMessage title="Select a plant" text="Choose the plant whose invoice identity you want to configure." />;
  }
  if (!online) {
    return <StateMessage title="Online connection required" text="Invoice profile changes affect future business documents and are intentionally not queued offline." />;
  }

  return (
    <Screen style={styles.safeArea} contentStyle={styles.screenContent} scroll>
      <BrickScreenHeader title="Business & Invoice Profile" subtitle="Details printed on future customer invoices" showBack />
      <View style={styles.body}>
        <View style={styles.infoCard}>
          <Info size={17} color="#1D4ED8" />
          <Text style={styles.infoText}>Details are frozen when a sale is posted. Editing this profile never rewrites an already-issued invoice. Logo is optional and not required in this release.</Text>
        </View>

        {profileQuery.isLoading ? (
          <View style={styles.loadingCard}><ActivityIndicator color="#0D8A58" /><Text style={styles.loadingText}>Loading invoice profile…</Text></View>
        ) : profileQuery.isError || !profileQuery.data ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>Unable to load the invoice profile. No changes can be saved until the existing profile is loaded successfully.</Text>
            <Pressable style={styles.secondaryButton} onPress={() => profileQuery.refetch()}><Text style={styles.secondaryButtonText}>Retry</Text></Pressable>
          </View>
        ) : (
          <>
            <View style={profileQuery.data.readiness.ready ? styles.readyCard : styles.warningCard}>
              <View style={styles.statusTitleRow}>
                {profileQuery.data.readiness.ready ? <CheckCircle2 size={17} color="#047857" /> : <Building2 size={17} color="#C2410C" />}
                <Text style={profileQuery.data.readiness.ready ? styles.readyTitle : styles.warningTitle}>Invoice profile: {profileQuery.data.readiness.ready ? 'Ready' : 'Setup required'}</Text>
              </View>
              {!profileQuery.data.readiness.ready ? <Text style={styles.warningText}>Complete the required identity and address fields before relying on this profile for customer-facing documents.</Text> : null}
            </View>

            {message ? <View style={message.type === 'success' ? styles.successCard : styles.errorCard}><Text style={message.type === 'success' ? styles.successText : styles.errorText}>{message.text}</Text></View> : null}

            <View style={styles.formCard}>
              <SectionTitle title="Business identity" subtitle="GSTIN remains controlled by GST & Tax Settings to avoid conflicting tax identity." />
              <Field label="Business / Trade Name" required><TextInput style={styles.input} value={form.businessName} onChangeText={(value) => patch('businessName', value)} placeholder="Business name" /></Field>
              <Field label="Legal Name (Optional)"><TextInput style={styles.input} value={form.legalName} onChangeText={(value) => patch('legalName', value)} placeholder="Legal entity name" /></Field>
              <Field label="GSTIN (Read-only)"><View style={styles.readOnlyField}><Text style={styles.readOnlyText}>{profileQuery.data.gstin ?? 'Not configured'}</Text></View></Field>
              <Field label="Phone"><TextInput style={styles.input} value={form.phone} onChangeText={(value) => patch('phone', value)} keyboardType="phone-pad" placeholder="Business contact number" /></Field>
              <Field label="Billing Email"><TextInput style={styles.input} value={form.email} onChangeText={(value) => patch('email', value)} keyboardType="email-address" autoCapitalize="none" placeholder="billing@example.com" /></Field>
            </View>

            <View style={styles.formCard}>
              <SectionTitle title="Invoice address" subtitle="Use the address customers should see on newly issued invoices." />
              <Field label="Address Line 1" required><TextInput style={styles.input} value={form.addressLine1} onChangeText={(value) => patch('addressLine1', value)} placeholder="Building / road / locality" /></Field>
              <Field label="Address Line 2 (Optional)"><TextInput style={styles.input} value={form.addressLine2} onChangeText={(value) => patch('addressLine2', value)} placeholder="Area / landmark" /></Field>
              <View style={styles.twoColumnRow}>
                <View style={styles.flexField}><Field label="City" required><TextInput style={styles.input} value={form.city} onChangeText={(value) => patch('city', value)} /></Field></View>
                <View style={styles.flexField}><Field label="District"><TextInput style={styles.input} value={form.district} onChangeText={(value) => patch('district', value)} /></Field></View>
              </View>
              <Field label="State" required>
                <Pressable style={styles.selectField} onPress={() => setStateModalOpen(true)}>
                  <Text style={selectedState ? styles.selectValue : styles.selectPlaceholder}>{selectedState ? `${selectedState.code} — ${selectedState.name}` : 'Select state'}</Text>
                  <ChevronDown size={17} color="#64748B" />
                </Pressable>
              </Field>
              <Field label="PIN Code" required><TextInput style={styles.input} value={form.postalCode} onChangeText={(value) => patch('postalCode', value.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} placeholder="6-digit PIN" /></Field>
            </View>

            <View style={styles.formCard}>
              <SectionTitle title="Invoice footer" subtitle="Keep this short and customer-friendly." />
              <Field label="Terms / Notes (Optional)"><TextInput style={[styles.input, styles.textArea]} value={form.invoiceTerms} onChangeText={(value) => patch('invoiceTerms', value.slice(0, 500))} multiline textAlignVertical="top" placeholder="Example: Payment due within 15 days." /></Field>
              <Text style={styles.characterCount}>{form.invoiceTerms.length}/500</Text>
            </View>

            <View style={styles.previewCard}>
              <Text style={styles.previewEyebrow}>INVOICE HEADER PREVIEW</Text>
              <Text style={styles.previewBusiness}>{form.businessName.trim() || 'Business Name'}</Text>
              {form.legalName.trim() && form.legalName.trim() !== form.businessName.trim() ? <Text style={styles.previewMuted}>Legal Name: {form.legalName.trim()}</Text> : null}
              <Text style={styles.previewAddress}>{previewAddress || 'Complete the invoice address to preview it here.'}</Text>
              {profileQuery.data.gstin ? <Text style={styles.previewStrong}>GSTIN: {profileQuery.data.gstin}{form.stateCode ? ` · State Code ${form.stateCode}` : ''}</Text> : <Text style={styles.previewMuted}>Non-GST / GSTIN not configured</Text>}
              {form.phone.trim() ? <Text style={styles.previewMuted}>{form.phone.trim()}</Text> : null}
              {form.email.trim() ? <Text style={styles.previewMuted}>{form.email.trim()}</Text> : null}
            </View>

            <PressableMotion scaleOnPress={0.98} style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={save} disabled={saving} accessibilityRole="button" accessibilityLabel="Save invoice profile">
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveButtonText}>Save Invoice Profile</Text>}
            </PressableMotion>
          </>
        )}
      </View>

      <Modal visible={stateModalOpen} animationType="slide" transparent onRequestClose={() => setStateModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View><Text style={styles.modalTitle}>Select state</Text><Text style={styles.modalSubtitle}>State and state code are saved together.</Text></View>
              <Pressable style={styles.modalClose} onPress={() => setStateModalOpen(false)}><X size={18} color="#334155" /></Pressable>
            </View>
            <TextInput style={styles.input} value={stateSearch} onChangeText={setStateSearch} placeholder="Search state or code" />
            <ScrollView style={styles.stateList} keyboardShouldPersistTaps="handled">
              {filteredStates.map((row) => (
                <Pressable key={row.code} style={[styles.stateOption, form.stateCode === row.code && styles.stateOptionSelected]} onPress={() => { setForm((current) => ({ ...current, stateCode: row.code, state: row.name })); setMessage(null); setStateSearch(''); setStateModalOpen(false); }}>
                  <Text style={styles.stateCode}>{row.code}</Text><Text style={styles.stateName}>{row.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function StateMessage({ title, text }: { title: string; text: string }) {
  return <Screen style={styles.safeArea} contentStyle={styles.screenContent} scroll><BrickScreenHeader title="Business & Invoice Profile" subtitle="Customer-facing invoice identity" showBack /><View style={styles.body}><View style={styles.warningCard}><Text style={styles.warningTitle}>{title}</Text><Text style={styles.warningText}>{text}</Text></View></View></Screen>;
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return <View style={styles.sectionTitleWrap}><Text style={styles.sectionTitle}>{title}</Text><Text style={styles.sectionSubtitle}>{subtitle}</Text></View>;
}

function Field({ label, required = false, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return <View style={styles.fieldWrap}><Text style={styles.fieldLabel}>{label}{required ? <Text style={styles.required}> *</Text> : null}</Text>{children}</View>;
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: '#C8EAD9' },
  screenContent: { padding: 0, backgroundColor: '#F8FAFC', gap: 0 },
  body: { padding: 16, paddingBottom: 44, gap: 14 },
  infoCard: { flexDirection: 'row', gap: 10, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF', borderRadius: 14, padding: 13 },
  infoText: { flex: 1, color: '#1E3A8A', fontSize: 12.5, lineHeight: 18 },
  loadingCard: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 16 },
  loadingText: { color: '#64748B', fontWeight: '600' },
  readyCard: { borderWidth: 1, borderColor: '#A7F3D0', backgroundColor: '#ECFDF5', borderRadius: 14, padding: 13, gap: 6 },
  warningCard: { borderWidth: 1, borderColor: '#FED7AA', backgroundColor: '#FFF7ED', borderRadius: 14, padding: 13, gap: 6 },
  errorCard: { borderWidth: 1, borderColor: '#FECACA', backgroundColor: '#FEF2F2', borderRadius: 14, padding: 13, gap: 10 },
  successCard: { borderWidth: 1, borderColor: '#A7F3D0', backgroundColor: '#ECFDF5', borderRadius: 14, padding: 13 },
  successText: { color: '#047857', fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  errorText: { color: '#B91C1C', fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  statusTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  readyTitle: { color: '#047857', fontSize: 13.5, fontWeight: '800' },
  warningTitle: { color: '#C2410C', fontSize: 13.5, fontWeight: '800' },
  warningText: { color: '#9A3412', fontSize: 12.5, lineHeight: 18 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 15, gap: 13 },
  sectionTitleWrap: { gap: 3, marginBottom: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  sectionSubtitle: { fontSize: 12, lineHeight: 17, color: '#64748B' },
  fieldWrap: { gap: 6 },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  required: { color: '#E11D48' },
  input: { minHeight: 46, borderWidth: 1.2, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, color: '#0F172A', fontSize: 14 },
  textArea: { minHeight: 104 },
  readOnlyField: { minHeight: 46, justifyContent: 'center', borderWidth: 1.2, borderColor: '#E2E8F0', borderRadius: 12, backgroundColor: '#F1F5F9', paddingHorizontal: 12 },
  readOnlyText: { color: '#475569', fontSize: 14, fontWeight: '600' },
  twoColumnRow: { flexDirection: 'row', gap: 10 },
  flexField: { flex: 1 },
  selectField: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.2, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12 },
  selectValue: { color: '#0F172A', fontSize: 14, fontWeight: '600' },
  selectPlaceholder: { color: '#94A3B8', fontSize: 14 },
  characterCount: { alignSelf: 'flex-end', color: '#94A3B8', fontSize: 11, marginTop: -7 },
  previewCard: { borderWidth: 1.3, borderColor: '#FDBA74', backgroundColor: '#FFF7ED', borderRadius: 16, padding: 16, gap: 5 },
  previewEyebrow: { color: '#C2410C', fontSize: 10.5, fontWeight: '900', letterSpacing: 1.1 },
  previewBusiness: { marginTop: 4, color: '#0F172A', fontSize: 21, fontWeight: '900' },
  previewAddress: { color: '#475569', fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  previewStrong: { color: '#334155', fontSize: 12.5, fontWeight: '800', marginTop: 2 },
  previewMuted: { color: '#64748B', fontSize: 12 },
  saveButton: { minHeight: 50, borderRadius: 13, backgroundColor: '#C2410C', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  secondaryButton: { alignSelf: 'flex-start', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FFFFFF' },
  secondaryButtonText: { color: '#B91C1C', fontWeight: '800', fontSize: 12.5 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.34)' },
  modalSheet: { maxHeight: '78%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 12 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 18, color: '#0F172A', fontWeight: '900' },
  modalSubtitle: { color: '#64748B', fontSize: 11.5, marginTop: 2 },
  modalClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  stateList: { marginTop: 2 },
  stateOption: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingHorizontal: 4 },
  stateOptionSelected: { backgroundColor: '#ECFDF5' },
  stateCode: { width: 28, color: '#0D8A58', fontWeight: '900', fontSize: 12 },
  stateName: { flex: 1, color: '#334155', fontSize: 13.5, fontWeight: '600' },
});
