import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { Screen } from '@/design-system/components/Screen';
import { TextField } from '@/design-system/components/TextField';
import { colors, spacing } from '@/design-system/tokens';
import { onboardingApi } from './api';

export function PlantSetupScreen() {
  const { t } = useTranslation();
  const [plantName, setPlantName] = useState(''); const [address, setAddress] = useState('');
  const [state, setState] = useState(''); const [district, setDistrict] = useState(''); const [mobile, setMobile] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (plantName.trim().length < 2 || address.trim().length < 5 || state.trim().length < 2 || district.trim().length < 2) { setError(t('onboarding.completeRequired')); return; }
    if (mobile && !/^[6-9]\d{9}$/.test(mobile)) { setError(t('onboarding.mobileInvalid')); return; }
    setBusy(true); setError(null);
    try {
      await onboardingApi.createPlant({ plantName: plantName.trim(), address: address.trim(), state: state.trim(), district: district.trim(), ...(mobile ? { mobile } : {}) });
      router.replace('/onboarding/masters');
    } catch { setError(t('onboarding.plantFailed')); } finally { setBusy(false); }
  };

  return <Screen><View style={styles.container}><Text style={styles.step}>{t('onboarding.stepPlant')}</Text><Text style={styles.title}>{t('onboarding.plantTitle')}</Text><Text style={styles.subtitle}>{t('onboarding.plantSubtitle')}</Text>
    <TextField label={t('onboarding.plantName')} value={plantName} onChangeText={setPlantName} />
    <TextField label={t('onboarding.address')} value={address} onChangeText={setAddress} multiline />
    <TextField label={t('onboarding.state')} value={state} onChangeText={setState} />
    <TextField label={t('onboarding.district')} value={district} onChangeText={setDistrict} />
    <TextField label={t('onboarding.plantMobileOptional')} value={mobile} onChangeText={setMobile} keyboardType="phone-pad" maxLength={10} />
    {error ? <Text style={styles.error}>{error}</Text> : null}<PrimaryButton label={busy ? t('common.continue') : t('onboarding.savePlant')} onPress={() => void submit()} disabled={busy} /></View></Screen>;
}
const styles = StyleSheet.create({ container: { gap: spacing.md, paddingVertical: spacing.xl }, step: { color: colors.primary, fontWeight: '800' }, title: { color: colors.text, fontSize: 28, fontWeight: '900' }, subtitle: { color: colors.textMuted, lineHeight: 22 }, error: { color: colors.danger } });
