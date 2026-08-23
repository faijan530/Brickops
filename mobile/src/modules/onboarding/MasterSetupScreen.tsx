import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { resolvePostAuth } from '@/modules/auth/post-auth';
import { onboardingApi } from './api';

export function MasterSetupScreen() {
  const { t } = useTranslation(); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await onboardingApi.completeDefaults();
      const user = useAuthAccessStore.getState().user;
      if (!user) { router.replace('/'); return; }
      router.replace(await resolvePostAuth(user));
    } catch { setError(t('onboarding.defaultsFailed')); } finally { setBusy(false); }
  };
  return <Screen><View style={styles.container}><Text style={styles.step}>{t('onboarding.stepMasters')}</Text><Text style={styles.title}>{t('onboarding.mastersTitle')}</Text><Text style={styles.subtitle}>{t('onboarding.mastersSubtitle')}</Text>
    <View style={styles.card}><Text style={styles.cardTitle}>{t('onboarding.defaultsIncluded')}</Text><Text style={styles.body}>{t('onboarding.defaultsList')}</Text></View>
    {error ? <Text style={styles.error}>{error}</Text> : null}<PrimaryButton label={busy ? t('onboarding.settingUp') : t('onboarding.useDefaults')} onPress={() => void submit()} disabled={busy} /></View></Screen>;
}
const styles = StyleSheet.create({ container: { gap: spacing.md, paddingVertical: spacing.xl }, step: { color: colors.primary, fontWeight: '800' }, title: { color: colors.text, fontSize: 28, fontWeight: '900' }, subtitle: { color: colors.textMuted, lineHeight: 22 }, card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm }, cardTitle: { color: colors.text, fontWeight: '800' }, body: { color: colors.textMuted, lineHeight: 22 }, error: { color: colors.danger } });
