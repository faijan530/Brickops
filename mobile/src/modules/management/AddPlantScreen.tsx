import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Building2, ShieldCheck } from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { Screen } from '@/design-system/components/Screen';
import { PressableMotion } from '@/design-system/motion';
import { canUseOwnerControl } from '@/modules/monitoring/model';
import { managementApi } from './api';

type FormState = {
  name: string;
  address: string;
  state: string;
  district: string;
  mobile: string;
};

const initialForm: FormState = {
  name: '',
  address: '',
  state: '',
  district: '',
  mobile: '',
};

const mobilePattern = /^[6-9]\d{9}$/;

export function AddPlantScreen() {
  const qc = useQueryClient();
  const user = useAuthAccessStore((state) => state.user);
  const accessMode = useAuthAccessStore((state) => state.mode);
  const isOwner = canUseOwnerControl(user?.role.name);
  const [form, setForm] = useState<FormState>(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (field: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
  };

  const submit = async () => {
    if (saving) return;

    const name = form.name.trim();
    const address = form.address.trim();
    const state = form.state.trim();
    const district = form.district.trim();
    const mobile = form.mobile.trim();

    if (name.length < 2 || name.length > 120) {
      setError('Plant name must be between 2 and 120 characters.');
      return;
    }
    if (address.length < 5 || address.length > 200) {
      setError('Plant address must be between 5 and 200 characters.');
      return;
    }
    if (state.length < 2 || state.length > 80 || district.length < 2 || district.length > 80) {
      setError('Please enter a valid state and district.');
      return;
    }
    if (mobile && !mobilePattern.test(mobile)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const plant = await managementApi.createPlant({
        name,
        address,
        state,
        district,
        ...(mobile ? { mobile } : {}),
      });
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['management', 'plants'] }),
        qc.invalidateQueries({ queryKey: ['p2c12'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      Alert.alert('Plant created', `${plant.name} is ready. You can now set it as the active plant and assign its responsible person.`, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (creationError) {
      setError(creationError instanceof Error ? creationError.message : 'Unable to create plant. Please review the details and your plan limit.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOwner) {
    return (
      <Screen>
        <BrickScreenHeader title="Add Plant" subtitle="Plant creation is managed by the account Owner." showBack onBack={() => router.back()} delay={0} />
        <View style={styles.noticeCard}>
          <ShieldCheck size={22} color="#64748B" />
          <View style={styles.noticeTextCol}>
            <Text style={styles.noticeTitle}>Owner access required</Text>
            <Text style={styles.noticeText}>Your existing plant-scoped workflows remain unchanged.</Text>
          </View>
        </View>
      </Screen>
    );
  }

  if (accessMode !== 'OPERATIONAL') {
    return (
      <Screen>
        <BrickScreenHeader title="Add Plant" subtitle="Connect to BrickOps before creating a plant." showBack onBack={() => router.back()} delay={0} />
        <View style={styles.offlineCard}>
          <AlertCircle size={22} color="#92400E" />
          <View style={styles.noticeTextCol}>
            <Text style={styles.offlineTitle}>Internet connection required</Text>
            <Text style={styles.noticeText}>New plants are not queued offline because plan limits and tenant access must be validated by the server at creation time.</Text>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <BrickScreenHeader
        title="Add New Plant"
        subtitle="Create another operational plant. Assign responsibility after creation."
        showBack
        onBack={() => router.back()}
        delay={0}
      />

      <View style={styles.introCard}>
        <View style={styles.iconTile}><Building2 size={21} color="#C2410C" /></View>
        <View style={styles.noticeTextCol}>
          <Text style={styles.noticeTitle}>Additional plant</Text>
          <Text style={styles.noticeText}>Your current subscription plant limit is checked automatically before the plant is created.</Text>
        </View>
      </View>

      <View style={styles.formCard}>
        <Input label="Plant Name" required value={form.name} maxLength={120} placeholder="e.g. Rewa Plant" onChangeText={(value) => update('name', value)} />
        <Input label="Plant Address" required value={form.address} maxLength={200} placeholder="Full plant address" multiline onChangeText={(value) => update('address', value)} />
        <View style={styles.twoColumn}>
          <View style={styles.flexField}><Input label="State" required value={form.state} maxLength={80} placeholder="State" onChangeText={(value) => update('state', value)} /></View>
          <View style={styles.flexField}><Input label="District" required value={form.district} maxLength={80} placeholder="District" onChangeText={(value) => update('district', value)} /></View>
        </View>
        <Input
          label="Plant Mobile"
          value={form.mobile}
          maxLength={10}
          keyboardType="number-pad"
          placeholder="Optional 10-digit mobile"
          onChangeText={(value) => update('mobile', value.replace(/\D/g, '').slice(0, 10))}
        />
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <AlertCircle size={18} color="#BE123C" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.actionRow}>
        <PressableMotion onPress={() => router.back()} scaleOnPress={0.98} style={styles.cancelButton} disabled={saving}>
          <Text style={styles.cancelText}>Cancel</Text>
        </PressableMotion>
        <PressableMotion onPress={() => void submit()} scaleOnPress={0.98} style={styles.createButton} disabled={saving}>
          {saving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.createText}>Create Plant</Text>}
        </PressableMotion>
      </View>
    </Screen>
  );
}

function Input({ label, required = false, multiline = false, ...props }: React.ComponentProps<typeof TextInput> & { label: string; required?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}{required ? <Text style={styles.required}> *</Text> : null}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.multilineInput]}
        placeholderTextColor="#94A3B8"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  introCard: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 18, backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FED7AA' },
  iconTile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  noticeCard: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 18, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#CBD5E1' },
  offlineCard: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 18, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' },
  noticeTextCol: { flex: 1 },
  noticeTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  offlineTitle: { fontSize: 15, fontWeight: '700', color: '#92400E' },
  noticeText: { marginTop: 4, fontSize: 13, lineHeight: 19, color: '#64748B' },
  formCard: { gap: 16, padding: 16, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  field: { flex: 1 },
  label: { marginBottom: 7, fontSize: 13, fontWeight: '700', color: '#334155' },
  required: { color: '#BE123C' },
  input: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 13, fontSize: 15, color: '#0F172A' },
  multilineInput: { minHeight: 88, paddingTop: 13, paddingBottom: 13 },
  twoColumn: { flexDirection: 'row', gap: 12 },
  flexField: { flex: 1 },
  errorCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 13, borderRadius: 14, backgroundColor: '#FFF1F2', borderWidth: 1, borderColor: '#FECDD3' },
  errorText: { flex: 1, fontSize: 13, lineHeight: 18, color: '#BE123C' },
  actionRow: { flexDirection: 'row', gap: 12, paddingBottom: 24 },
  cancelButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  createButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#E9500E' },
  createText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
