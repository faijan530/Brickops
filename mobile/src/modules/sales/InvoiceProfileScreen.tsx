import React, { useEffect, useMemo, useState } from 'react';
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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, ChevronDown, FileText, X } from 'lucide-react-native';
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

const EMPTY: FormState = {
  businessName: '', legalName: '', addressLine1: '', addressLine2: '', city: '', district: '',
  state: '', stateCode: '', postalCode: '', phone: '', email: '', invoiceTerms: '',
};

const STATE_OPTIONS = Object.entries(GST_STATE_CODES)
  .map(([name, code]) => ({ code, name: name.replace(/\b\w/g, (c) => c.toUpperCase()) }))
  .sort((a, b) => a.code.localeCompare(b.code));

export function InvoiceProfileScreen() {
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const mode = useAuthAccessStore((s) => s.mode);
  const qc = useQueryClient();
  const online = mode !== 'OFFLINE_LAST_VERIFIED' && mode !== 'ANONYMOUS';
  const canManage = user?.role?.name === 'Owner' || user?.role?.name === 'Manager';
  const [form, setForm] = useState<FormState>(EMPTY);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [stateModal, setStateModal] = useState(false);

  const profile = useQuery({
    queryKey: ['sales', 'invoice-profile', plantId],
    queryFn: () => salesApi.invoiceProfile(plantId!),
    enabled: Boolean(plantId && online && canManage),
    staleTime: 30_000,
    retry: 1,
  });

  useEffect(() => {
    if (!profile.data) return;
    setForm({
      businessName: profile.data.businessName ?? '',
      legalName: profile.data.legalName ?? '',
      addressLine1: profile.data.addressLine1 ?? '',
      addressLine2: profile.data.addressLine2 ?? '',
      city: profile.data.city ?? '',
      district: profile.data.district ?? '',
      state: profile.data.state ?? '',
      stateCode: profile.data.stateCode ?? '',
      postalCode: profile.data.postalCode ?? '',
      phone: profile.data.phone ?? '',
      email: profile.data.email ?? '',
      invoiceTerms: profile.data.invoiceTerms ?? '',
    });
  }, [profile.data]);

  const saveMutation = useMutation({
    mutationFn: (payload: InvoiceProfilePayload) => salesApi.saveInvoiceProfile(payload),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['sales', 'invoice-profile', plantId] });
      setMessage({ type: 'success', text: 'Saved. New invoices will use these details; existing invoices stay unchanged.' });
    },
    onError: (error: any) => setMessage({ type: 'error', text: error?.userMessage ?? error?.message ?? 'Unable to save invoice profile.' }),
  });

  const selectedState = useMemo(() => STATE_OPTIONS.find((row) => row.code === form.stateCode), [form.stateCode]);
  const previewAddress = useMemo(() => [form.addressLine1, form.addressLine2, form.city, form.district, form.state, form.postalCode].map((v) => v.trim()).filter(Boolean).join(', '), [form]);
  const patch = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setMessage(null);
  };

  const save = () => {
    setMessage(null);
    if (!plantId) return setMessage({ type: 'error', text: 'Select a plant first.' });
    if (!canManage) return setMessage({ type: 'error', text: 'Only Owner or Manager can change invoice profile details.' });
    if (!online) return setMessage({ type: 'error', text: 'Internet connection is required to change invoice profile details.' });
    if (!form.businessName.trim()) return setMessage({ type: 'error', text: 'Business / trade name is required.' });
    if (!form.addressLine1.trim() || !form.city.trim() || !form.state.trim() || !form.stateCode) return setMessage({ type: 'error', text: 'Complete the invoice address and select a state.' });
    if (!/^\d{6}$/.test(form.postalCode.trim())) return setMessage({ type: 'error', text: 'PIN code must contain exactly 6 digits.' });
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setMessage({ type: 'error', text: 'Enter a valid billing email.' });

    saveMutation.mutate({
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
    });
  };

  return (
    <Screen style={styles.screen} contentStyle={styles.content} scroll={true}>
      <BrickScreenHeader title="Business & Invoice Profile" subtitle="Details printed on future customer invoices" showBack={true} delay={0} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.body}>
          {!canManage ? <Notice tone="warning" text="Only Owner or Manager accounts can change business details printed on invoices." /> : null}
          {!online ? <Notice tone="warning" text="Connect to the internet to load or change invoice profile settings." /> : null}
          {!plantId ? <Notice tone="warning" text="Select an active plant before configuring invoice details." /> : null}
          {message ? <Notice tone={message.type === 'success' ? 'success' : 'error'} text={message.text} /> : null}

          {profile.isLoading ? <View style={styles.loadingCard}><ActivityIndicator color="#0D8A58" /><Text style={styles.muted}>Loading invoice profile…</Text></View> : null}

          {canManage && online && plantId ? (
            <>
              <View style={styles.infoCard}>
                <FileText size={20} color="#0D8A58" />
                <View style={styles.flex}>
                  <Text style={styles.infoTitle}>Issued invoices remain immutable</Text>
                  <Text style={styles.infoText}>Changes here apply only to invoices created after you save. GSTIN is managed separately in GST & Tax Settings.</Text>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.sectionTitleRow}><Building2 size={18} color="#0F172A" /><Text style={styles.sectionTitle}>Business identity</Text></View>
                <Field label="Business / Trade Name *" value={form.businessName} onChangeText={(v) => patch('businessName', v)} />
                <Field label="Legal Name (Optional)" value={form.legalName} onChangeText={(v) => patch('legalName', v)} />
                <View style={styles.field}><Text style={styles.label}>GSTIN</Text><View style={styles.readonly}><Text style={styles.readonlyText}>{profile.data?.gstin ?? 'Not configured'}</Text></View><Text style={styles.help}>Manage GSTIN from GST & Tax Settings.</Text></View>
                <Field label="Phone" value={form.phone} onChangeText={(v) => patch('phone', v)} keyboardType="phone-pad" />
                <Field label="Billing Email" value={form.email} onChangeText={(v) => patch('email', v)} keyboardType="email-address" autoCapitalize="none" />
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Invoice address</Text>
                <Field label="Address Line 1 *" value={form.addressLine1} onChangeText={(v) => patch('addressLine1', v)} />
                <Field label="Address Line 2" value={form.addressLine2} onChangeText={(v) => patch('addressLine2', v)} />
                <Field label="City *" value={form.city} onChangeText={(v) => patch('city', v)} />
                <Field label="District" value={form.district} onChangeText={(v) => patch('district', v)} />
                <View style={styles.field}>
                  <Text style={styles.label}>State *</Text>
                  <Pressable style={styles.select} onPress={() => setStateModal(true)} accessibilityRole="button">
                    <Text style={selectedState ? styles.selectText : styles.placeholder}>{selectedState ? `${selectedState.code} — ${selectedState.name}` : 'Select state'}</Text>
                    <ChevronDown size={18} color="#64748B" />
                  </Pressable>
                </View>
                <Field label="PIN Code *" value={form.postalCode} onChangeText={(v) => patch('postalCode', v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" />
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Invoice terms / notes</Text>
                <TextInput style={[styles.input, styles.multiline]} multiline maxLength={500} value={form.invoiceTerms} onChangeText={(v) => patch('invoiceTerms', v)} placeholder="Example: Payment due within 15 days." placeholderTextColor="#94A3B8" />
              </View>

              <View style={styles.previewCard}>
                <Text style={styles.previewEyebrow}>INVOICE HEADER PREVIEW</Text>
                <Text style={styles.previewName}>{form.businessName.trim() || 'Business Name'}</Text>
                {form.legalName.trim() && form.legalName.trim() !== form.businessName.trim() ? <Text style={styles.previewSub}>Legal Name: {form.legalName.trim()}</Text> : null}
                <Text style={styles.previewAddress}>{previewAddress || 'Complete the business address to preview it here.'}</Text>
                {profile.data?.gstin ? <Text style={styles.previewGstin}>GSTIN: {profile.data.gstin}{form.stateCode ? ` · State ${form.stateCode}` : ''}</Text> : null}
                {form.phone.trim() ? <Text style={styles.previewSub}>{form.phone.trim()}</Text> : null}
                {form.email.trim() ? <Text style={styles.previewSub}>{form.email.trim()}</Text> : null}
              </View>

              <PressableMotion scaleOnPress={0.98} style={[styles.saveButton, saveMutation.isPending && styles.disabled]} onPress={save} disabled={saveMutation.isPending} accessibilityRole="button">
                {saveMutation.isPending ? <ActivityIndicator color="#FFFFFF" /> : <><CheckCircle2 size={18} color="#FFFFFF" /><Text style={styles.saveText}>Save Invoice Profile</Text></>}
              </PressableMotion>
            </>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      <Modal visible={stateModal} animationType="slide" transparent onRequestClose={() => setStateModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Select State</Text><Pressable onPress={() => setStateModal(false)} hitSlop={10}><X size={22} color="#0F172A" /></Pressable></View>
            <ScrollView>
              {STATE_OPTIONS.map((option) => (
                <Pressable key={option.code} style={styles.stateRow} onPress={() => { setForm((current) => ({ ...current, state: option.name, stateCode: option.code })); setMessage(null); setStateModal(false); }}>
                  <Text style={styles.stateCode}>{option.code}</Text><Text style={styles.stateName}>{option.name}</Text>
                  {form.stateCode === option.code ? <CheckCircle2 size={18} color="#0D8A58" /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function Field(props: { label: string; value: string; onChangeText: (value: string) => void; keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'number-pad'; autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters' }) {
  return <View style={styles.field}><Text style={styles.label}>{props.label}</Text><TextInput style={styles.input} value={props.value} onChangeText={props.onChangeText} keyboardType={props.keyboardType ?? 'default'} autoCapitalize={props.autoCapitalize} placeholderTextColor="#94A3B8" /></View>;
}

function Notice({ tone, text }: { tone: 'warning' | 'error' | 'success'; text: string }) {
  const box = tone === 'success' ? styles.noticeSuccess : tone === 'error' ? styles.noticeError : styles.noticeWarning;
  const color = tone === 'success' ? '#047857' : tone === 'error' ? '#B91C1C' : '#92400E';
  return <View style={[styles.notice, box]}><Text style={[styles.noticeText, { color }]}>{text}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { paddingBottom: 32 },
  body: { paddingHorizontal: 16, gap: 14 },
  flex: { flex: 1 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', padding: 16, gap: 14 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155' },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0F172A', backgroundColor: '#FFFFFF' },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  readonly: { minHeight: 46, justifyContent: 'center', borderRadius: 12, paddingHorizontal: 12, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  readonlyText: { color: '#475569', fontSize: 15 },
  help: { fontSize: 12, color: '#64748B' },
  select: { minHeight: 46, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFFFFF' },
  selectText: { fontSize: 15, color: '#0F172A' },
  placeholder: { fontSize: 15, color: '#94A3B8' },
  infoCard: { flexDirection: 'row', gap: 12, borderRadius: 16, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0', padding: 14 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#065F46' },
  infoText: { marginTop: 3, fontSize: 12, lineHeight: 18, color: '#047857' },
  loadingCard: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF', padding: 14 },
  muted: { color: '#64748B', fontSize: 13 },
  previewCard: { borderRadius: 18, borderWidth: 1, borderColor: '#FED7AA', backgroundColor: '#FFF7ED', padding: 16 },
  previewEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.3, color: '#C2410C' },
  previewName: { marginTop: 8, fontSize: 22, fontWeight: '800', color: '#0F172A' },
  previewAddress: { marginTop: 8, fontSize: 13, lineHeight: 19, color: '#475569' },
  previewGstin: { marginTop: 7, fontSize: 13, fontWeight: '700', color: '#334155' },
  previewSub: { marginTop: 3, fontSize: 12, color: '#64748B' },
  saveButton: { minHeight: 50, borderRadius: 14, backgroundColor: '#C2410C', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  notice: { borderRadius: 14, borderWidth: 1, padding: 13 },
  noticeWarning: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  noticeError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  noticeSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  noticeText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' },
  modalSheet: { maxHeight: '75%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  stateRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  stateCode: { width: 28, fontWeight: '800', color: '#0D8A58' },
  stateName: { flex: 1, fontSize: 14, color: '#334155' },
});
