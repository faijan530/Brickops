import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Building2, CheckCircle2, ImageIcon, Save, ShieldCheck, Trash2 } from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickLoadingSpinner } from '@/design-system/components/BrickLoadingSpinner';
import { PressableMotion } from '@/design-system/motion';
import { tenantProfileApi, type TenantProfile, type TenantProfileUpdate } from './profile-api';

type FormState = {
  businessName: string;
  legalName: string;
  gstin: string;
  mobile: string;
  email: string;
  address: string;
  state: string;
  district: string;
  pincode: string;
  defaultTimezone: string;
};

const emptyForm: FormState = {
  businessName: '',
  legalName: '',
  gstin: '',
  mobile: '',
  email: '',
  address: '',
  state: '',
  district: '',
  pincode: '',
  defaultTimezone: 'Asia/Kolkata',
};

function toForm(profile: TenantProfile): FormState {
  return {
    businessName: profile.businessName ?? '',
    legalName: profile.legalName ?? '',
    gstin: profile.gstin ?? '',
    mobile: profile.mobile ?? '',
    email: profile.email ?? '',
    address: profile.address ?? '',
    state: profile.state ?? '',
    district: profile.district ?? '',
    pincode: profile.pincode ?? '',
    defaultTimezone: profile.defaultTimezone || 'Asia/Kolkata',
  };
}

function optional(value: string) {
  const next = value.trim();
  return next ? next : null;
}

export function BusinessProfileScreen() {
  const qc = useQueryClient();
  const user = useAuthAccessStore((state) => state.user);
  const isOwner = user?.role.name === 'Owner';
  const [form, setForm] = useState<FormState>(emptyForm);
  const [feedback, setFeedback] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['tenant', 'business-profile'],
    queryFn: tenantProfileApi.get,
  });

  useEffect(() => {
    if (query.data) setForm(toForm(query.data));
  }, [query.data]);

  const save = useMutation({
    mutationFn: (patch: TenantProfileUpdate) => tenantProfileApi.update(patch),
    onSuccess: async (profile) => {
      setForm(toForm(profile));
      setFeedback('Business profile updated.');
      await qc.invalidateQueries({ queryKey: ['tenant', 'business-profile'] });
    },
    onError: () => setFeedback('Could not update the business profile. Check the entered details and try again.'),
  });

  const removeLogo = useMutation({
    mutationFn: tenantProfileApi.removeLogo,
    onSuccess: async () => {
      setFeedback('Business logo removed.');
      await qc.invalidateQueries({ queryKey: ['tenant', 'business-profile'] });
    },
    onError: () => setFeedback('Could not remove the business logo.'),
  });

  const setField = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFeedback(null);
  };

  const submit = () => {
    if (!isOwner || save.isPending) return;
    if (!form.businessName.trim()) {
      setFeedback('Business name is required.');
      return;
    }

    save.mutate({
      businessName: form.businessName.trim(),
      legalName: optional(form.legalName),
      gstin: optional(form.gstin)?.toUpperCase() ?? null,
      mobile: optional(form.mobile),
      email: optional(form.email),
      address: optional(form.address),
      state: optional(form.state),
      district: optional(form.district),
      pincode: optional(form.pincode),
      defaultTimezone: form.defaultTimezone.trim(),
    });
  };

  return (
    <Screen
      style={styles.safe}
      contentStyle={styles.content}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <BrickScreenHeader
        title="Business profile"
        subtitle="Manage the business identity and contact details used across BrickOps."
        showBack
        delay={0}
      />

      <View style={styles.body}>
        {!isOwner ? (
          <View style={styles.notice}>
            <ShieldCheck size={18} color="#92400E" />
            <Text style={styles.noticeText}>Only the account Owner can change business identity. You can review the current details.</Text>
          </View>
        ) : null}

        {feedback ? (
          <View style={styles.feedback}>
            {feedback.startsWith('Business') ? <CheckCircle2 size={17} color="#047857" /> : <AlertCircle size={17} color="#B45309" />}
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        ) : null}

        {query.isLoading ? (
          <View style={styles.loadingCard}>
            <BrickLoadingSpinner />
            <Text style={styles.loadingText}>Loading business profile…</Text>
          </View>
        ) : null}

        {query.isError ? (
          <View style={styles.errorCard}>
            <AlertCircle size={18} color="#BE123C" />
            <Text style={styles.errorText}>Business profile could not be loaded.</Text>
          </View>
        ) : null}

        {query.data ? (
          <>
            <View style={styles.identityCard}>
              <View style={styles.identityHeader}>
                <View style={styles.identityIcon}><Building2 size={22} color="#047857" /></View>
                <View style={styles.identityText}>
                  <Text style={styles.identityTitle}>{query.data.businessName}</Text>
                  <Text style={styles.identitySub}>Tenant-wide business identity</Text>
                </View>
              </View>

              <View style={styles.logoRow}>
                <View style={styles.logoBox}><ImageIcon size={24} color="#64748B" /></View>
                <View style={styles.logoText}>
                  <Text style={styles.fieldLabel}>Business logo</Text>
                  <Text style={styles.helper}>
                    {query.data.logo.available
                      ? 'Logo is configured. Upload/replacement uses the Web Business Profile until a verified native picker is added.'
                      : 'No logo configured. Logo upload is available from the Web Business Profile.'}
                  </Text>
                </View>
                {isOwner && query.data.logo.available ? (
                  <PressableMotion
                    onPress={() => void removeLogo.mutate()}
                    disabled={removeLogo.isPending}
                    scaleOnPress={0.96}
                    style={styles.removeLogoButton}
                  >
                    <Trash2 size={16} color="#BE123C" />
                  </PressableMotion>
                ) : null}
              </View>
            </View>

            <View style={styles.formCard}>
              <Field label="Business name" value={form.businessName} onChange={(v) => setField('businessName', v)} disabled={!isOwner} required />
              <Field label="Legal name" value={form.legalName} onChange={(v) => setField('legalName', v)} disabled={!isOwner} />
              <Field label="GSTIN" value={form.gstin} onChange={(v) => setField('gstin', v.toUpperCase())} disabled={!isOwner} autoCapitalize="characters" maxLength={15} />
              <Field label="Mobile" value={form.mobile} onChange={(v) => setField('mobile', v)} disabled={!isOwner} keyboardType="phone-pad" maxLength={10} />
              <Field label="Email" value={form.email} onChange={(v) => setField('email', v)} disabled={!isOwner} keyboardType="email-address" autoCapitalize="none" />
              <Field label="Business address" value={form.address} onChange={(v) => setField('address', v)} disabled={!isOwner} multiline />
              <View style={styles.row}>
                <View style={styles.half}><Field label="State" value={form.state} onChange={(v) => setField('state', v)} disabled={!isOwner} /></View>
                <View style={styles.half}><Field label="District" value={form.district} onChange={(v) => setField('district', v)} disabled={!isOwner} /></View>
              </View>
              <Field label="PIN code" value={form.pincode} onChange={(v) => setField('pincode', v)} disabled={!isOwner} keyboardType="number-pad" maxLength={6} />
              <Field
                label="Timezone"
                value={form.defaultTimezone}
                onChange={(v) => setField('defaultTimezone', v)}
                disabled={!isOwner}
                helper="Use an IANA timezone such as Asia/Kolkata."
                autoCapitalize="none"
              />

              <View style={styles.localeRow}>
                <Text style={styles.fieldLabel}>Default locale</Text>
                <Text style={styles.readOnlyValue}>{query.data.defaultLocale}</Text>
                <Text style={styles.helper}>Current BrickOps locale registry is server-controlled.</Text>
              </View>

              {isOwner ? (
                <PressableMotion
                  onPress={submit}
                  disabled={save.isPending}
                  scaleOnPress={0.97}
                  style={styles.saveButton}
                >
                  <Save size={17} color="#FFFFFF" />
                  <Text style={styles.saveText}>{save.isPending ? 'Saving…' : 'Save profile'}</Text>
                </PressableMotion>
              ) : null}
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  required,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  maxLength,
  multiline,
  helper,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  multiline?: boolean;
  helper?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}{required ? ' *' : ''}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        editable={!disabled}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline, disabled && styles.inputDisabled]}
        placeholderTextColor="#94A3B8"
      />
      {helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8FAFC', paddingBottom: 90 },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30, gap: 14 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, backgroundColor: '#FFFBEB', borderColor: '#FDE68A', borderWidth: 1, borderRadius: 14, padding: 12 },
  noticeText: { flex: 1, color: '#78350F', fontSize: 12, lineHeight: 18, fontWeight: '600' },
  feedback: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 14, padding: 12 },
  feedbackText: { flex: 1, color: '#334155', fontSize: 12, lineHeight: 18, fontWeight: '600' },
  loadingCard: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 18 },
  loadingText: { color: '#64748B', fontSize: 12 },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFF1F2', borderColor: '#FECDD3', borderWidth: 1, borderRadius: 14, padding: 12 },
  errorText: { color: '#9F1239', fontSize: 12, fontWeight: '600' },
  identityCard: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 20, padding: 16, gap: 15 },
  identityHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  identityIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' },
  identityText: { flex: 1 },
  identityTitle: { color: '#0F172A', fontSize: 17, fontWeight: '800' },
  identitySub: { color: '#64748B', fontSize: 11, marginTop: 2 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F8FAFC', borderRadius: 14, padding: 11 },
  logoBox: { width: 46, height: 46, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  logoText: { flex: 1 },
  removeLogoButton: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#FFF1F2', alignItems: 'center', justifyContent: 'center' },
  formCard: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderWidth: 1, borderRadius: 20, padding: 16, gap: 13 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  field: { gap: 5 },
  fieldLabel: { color: '#334155', fontSize: 12, fontWeight: '800' },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, color: '#0F172A', fontSize: 13, fontWeight: '500' },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  inputDisabled: { backgroundColor: '#F8FAFC', color: '#64748B' },
  helper: { color: '#64748B', fontSize: 10.5, lineHeight: 15 },
  localeRow: { backgroundColor: '#F8FAFC', borderRadius: 12, padding: 11, gap: 3 },
  readOnlyValue: { color: '#0F172A', fontSize: 13, fontWeight: '700' },
  saveButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#0D8A58', borderRadius: 13, marginTop: 3 },
  saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
