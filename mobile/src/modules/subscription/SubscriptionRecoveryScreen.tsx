import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { Screen } from '@/design-system/components/Screen';
import { colors, spacing } from '@/design-system/tokens';

export function SubscriptionRecoveryScreen() {
  const { t } = useTranslation();
  return <Screen scroll={false}><View style={styles.center}><Text style={styles.title}>{t('subscription.ownerTitle')}</Text><Text style={styles.body}>{t('subscription.ownerBody')}</Text><PrimaryButton label={t('common.retry')} onPress={() => router.replace('/')} /></View></Screen>;
}
const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center', gap: spacing.md }, title: { color: colors.text, fontSize: 28, fontWeight: '900' }, body: { color: colors.textMuted, lineHeight: 24 } });
