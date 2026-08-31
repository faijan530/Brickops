import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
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
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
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

  const save = async () => {
    setMessage(null);
    if (mode !== 'OPERATIONAL') return setMessage({ type: 'error', text: 'Internet connection is required to add or update a customer.' });
    if (form.name.trim().length < 2) return setMessage({ type: 'error', text: 'Please enter the customer or business name.' });
    if (!isValidIndianMobile(form.mobile.trim())) return setMessage({ type: 'error', text: 'Please enter a valid 10-digit mobile number.' });

    const gstin = form.gstin.trim().toUpperCase();
    if (gstin && !isValidGstin(gstin)) {
      return setMessage({ type: 'error', text: 'GSTIN looks incorrect. Enter the 15-character GSTIN exactly as shown on the GST certificate.' });
    }
    if (gstin && !form.state.trim()) {
      return setMessage({ type: 'error', text: 'Please select the customer state when entering a GSTIN.' });
    }
    if (gstin && form.state.trim() && !isGstinStateConsistent(gstin, form.state.trim())) {
      return setMessage({ type: 'error', text: 'This GSTIN does not match the selected state. Check the GSTIN or choose the correct state.' });
    }

    const creditLimit = form.creditLimit.trim() === '' ? null : Number(form.creditLimit);
    if (creditLimit !== null && (!Number.isFinite(creditLimit) || creditLimit < 0)) {
      return setMessage({ type: 'error', text: 'Credit limit cannot be negative. Enter a valid amount or leave it blank.' });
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
          ...(opening > 0 ? {
            openingBalance: {
              amount: opening,
              balanceType: form.openingType,
              asOfDate: new Date().toISOString(),
            },
          } : {}),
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
      setMessage({ type: 'error', text: error?.userMessage ?? error?.message ?? "We couldn't save this customer. Please check the details and try again." });
    } finally {
      setBusy(false);
    }
  };

  if (edit && existing.isLoading) {
    return <Screen><BrickScreenHeader title="Edit Customer" subtitle="Loading customer details…" showBack /><View style={s.loading}><ActivityIndicator color="#0D8A58" /><Text style={s.help}>Loading customer…</Text></View></Screen>;
  }
  if (edit && existing.isError) {
    return <Screen><BrickScreenHeader title="Edit Customer" showBack /><Banner text={(existing.error as any)?.userMessage ?? (existing.error as any)?.message ?? 'Customer could not be loaded.'} /></Screen>;
  }

  return (
    <Screen>
      <BrickScreenHeader
        title={edit ? 'Edit Customer' : 'Add Customer'}
        subtitle="Customer state is used automatically for GST place-of-supply calculation."
        showBack
      />

      <Section title="Customer Details">
        <Field label="Customer / Business Name" value={form.name} onChangeText={(value) => patch({ name: value })} placeholder="e.g. Ramesh Traders" />
        <Field label="Mobile Number (Optional)" value={form.mobile} onChangeText={(value) => patch({ mobile: value.replace(/\D/g, '').slice(0, 10) })} keyboardType="phone-pad" placeholder="9876543210" />
        <Field label="GSTIN (Optional)" value={form.gstin} onChangeText={(value) => patch({ gstin: value.toUpperCase().slice(0, 15) })} autoCapitalize="characters" placeholder="15-character GSTIN" />
        {form.gstin.trim() ? <Text style={s.help}>GSTIN State Code: {gstinStateCode || '-'}. Select the same state below.</Text> : <Text style={s.help}>Leave GSTIN blank for an unregistered/B2C customer. A state can still be saved for GST billing.</Text>}
      </Section>

      <Section title="Address & State">
        <Text style={s.label}>State {form.gstin ? '(Required with GSTIN)' : '(Recommended for GST billing)'}</Text>
        <Pressable style={s.selector} onPress={() => setStateModal(true)}><Text style={selectedState ? s.selectorValue : s.placeholder}>{selectedState ? `${selectedState.code ? `${selectedState.code} — ` : ''}${selectedState.name}` : 'Select state'}</Text><Text style={s.chevron}>⌄</Text></Pressable>
        <Field label="District (Optional)" value={form.district} onChangeText={(value) => patch({ district: value })} placeholder="e.g. Singrauli" />
        <Field label="Billing / Delivery Address (Optional)" value={form.address} onChangeText={(value) => patch({ address: value })} placeholder="Village, post, district, landmark…" multiline />
      </Section>

      <Section title="Credit & Notes">
        <Field label="Credit Limit (Optional)" value={form.creditLimit} onChangeText={(value) => patch({ creditLimit: value })} keyboardType="decimal-pad" placeholder="0.00" />
        <Field label="Notes (Optional)" value={form.notes} onChangeText={(value) => patch({ notes: value })} placeholder="Contact person, delivery preference, remarks…" multiline />
      </Section>

      {!edit && <Section title="Opening Balance (Optional)">
        <Text style={s.help}>Use this only for balances that existed before the customer was added to BrickOps.</Text>
        <Field label="Opening Amount" value={form.openingAmount} onChangeText={(value) => patch({ openingAmount: value })} keyboardType="decimal-pad" placeholder="0.00" />
        <View style={s.segmentRow}>
          <Segment selected={form.openingType === 'CUSTOMER_OWES'} label="Customer Owes Us" onPress={() => patch({ openingType: 'CUSTOMER_OWES' })} />
          <Segment selected={form.openingType === 'ADVANCE'} label="Customer Advance" onPress={() => patch({ openingType: 'ADVANCE' })} />
        </View>
      </Section>}

      {message && <Banner text={message.text} success={message.type === 'success'} />}
      <Pressable style={[s.primary, busy && s.disabled]} onPress={save} disabled={busy}>{busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.primaryText}>{edit ? 'Save Changes' : 'Save Customer'}</Text>}</Pressable>

      <Modal visible={stateModal} transparent animationType="slide" onRequestClose={() => setStateModal(false)}>
        <View style={s.backdrop}><View style={s.sheet}><View style={s.modalHeader}><Text style={s.modalTitle}>Select State</Text><Pressable onPress={() => setStateModal(false)}><Text style={s.close}>✕</Text></Pressable></View><ScrollView>{STATES.map((state) => <Pressable key={state.code} style={s.stateRow} onPress={() => { patch({ state: state.name }); setStateModal(false); }}><Text style={s.stateText}>{state.code} — {state.name}</Text>{state.name === form.state && <Text style={s.check}>✓</Text>}</Pressable>)}</ScrollView></View></View>
      </Modal>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) { return <View style={s.section}><Text style={s.sectionTitle}>{title}</Text>{children}</View>; }
function Field(props: { label: string; value: string; onChangeText: (value: string) => void; placeholder?: string; keyboardType?: 'default' | 'phone-pad' | 'decimal-pad'; multiline?: boolean; autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters' }) { return <View style={s.field}><Text style={s.label}>{props.label}</Text><TextInput style={[s.input, props.multiline && s.textarea]} value={props.value} onChangeText={props.onChangeText} placeholder={props.placeholder} placeholderTextColor="#94A3B8" keyboardType={props.keyboardType ?? 'default'} multiline={props.multiline} autoCapitalize={props.autoCapitalize} /></View>; }
function Segment({ selected, label, onPress }: { selected: boolean; label: string; onPress: () => void }) { return <Pressable style={[s.segment, selected && s.segmentSelected]} onPress={onPress}><Text style={[s.segmentText, selected && s.segmentTextSelected]}>{label}</Text></Pressable>; }
function Banner({ text, success = false }: { text: string; success?: boolean }) { return <View style={[s.banner, success ? s.bannerSuccess : s.bannerError]}><Text style={[s.bannerText, success ? s.bannerSuccessText : s.bannerErrorText]}>{text}</Text></View>; }

const s = StyleSheet.create({
  section: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 15, gap: 12 }, sectionTitle: { color: '#0F172A', fontSize: 16, fontWeight: '900' },
  field: { gap: 6 }, label: { color: '#334155', fontSize: 12, fontWeight: '800' }, help: { color: '#64748B', fontSize: 11.5, lineHeight: 16 }, input: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 9, color: '#0F172A', fontSize: 14 }, textarea: { minHeight: 80, textAlignVertical: 'top' },
  selector: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: '#FFFFFF', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, selectorValue: { color: '#0F172A', fontSize: 14, fontWeight: '700' }, placeholder: { color: '#94A3B8', fontSize: 14 }, chevron: { color: '#64748B', fontSize: 18 },
  segmentRow: { flexDirection: 'row', gap: 8 }, segment: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }, segmentSelected: { borderColor: '#0D8A58', backgroundColor: '#ECFDF5' }, segmentText: { color: '#475569', fontSize: 11.5, fontWeight: '700', textAlign: 'center' }, segmentTextSelected: { color: '#047857' },
  primary: { minHeight: 54, backgroundColor: '#C2410C', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' }, disabled: { opacity: 0.6 }, loading: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10 },
  banner: { borderWidth: 1, borderRadius: 12, padding: 12 }, bannerError: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }, bannerSuccess: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }, bannerText: { fontSize: 12.5, lineHeight: 18, fontWeight: '600' }, bannerErrorText: { color: '#B91C1C' }, bannerSuccessText: { color: '#047857' },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }, sheet: { maxHeight: '84%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16 }, modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }, modalTitle: { color: '#0F172A', fontSize: 18, fontWeight: '900' }, close: { color: '#64748B', fontSize: 20, padding: 4 }, stateRow: { minHeight: 54, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E2E8F0', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, stateText: { color: '#0F172A', fontSize: 13.5, fontWeight: '700' }, check: { color: '#0D8A58', fontSize: 18, fontWeight: '900' },
});