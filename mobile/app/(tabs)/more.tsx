import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { colors, radius, spacing } from '@/design-system/tokens';
import { logoutCurrentAccount } from '@/modules/auth/logout';

export default function MoreScreen() {
  const { t } = useTranslation();
  const [loggingOut, setLoggingOut] = useState(false);
  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutCurrentAccount();
    router.replace('/login');
  };
  return (
    <Screen>
      <Text style={styles.title}>{t('navigation.more')}</Text>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('language.changeTitle')}</Text>
        <Text style={styles.body}>{t('language.changeSubtitle')}</Text>
        <PrimaryButton label={t('common.change')} onPress={() => router.push('/language')} />
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('auth.account')}</Text>
        <Text style={styles.body}>{t('auth.logoutBody')}</Text>
        <PrimaryButton label={loggingOut ? t('auth.loggingOut') : t('auth.logout')} onPress={() => void logout()} disabled={loggingOut} />
      </View>
      <View style={styles.card}><Text style={styles.body}>{t('foundation.placeholder')}</Text></View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '800' }, sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22 }
});
