import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { Screen } from '@/design-system/components/Screen';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { colors, radius, spacing } from '@/design-system/tokens';
import { logoutCurrentAccount } from '@/modules/auth/logout';

export default function MoreScreen() {
  const { t } = useTranslation();
  const sync = useAppStore((state) => state.sync);
  const [loggingOut, setLoggingOut] = useState(false);
  const unsynced = sync.pending + sync.needsAttention;

  const performLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutCurrentAccount();
    router.replace('/login');
  };

  const logout = () => {
    if (unsynced === 0) { void performLogout(); return; }
    Alert.alert(
      t('syncCenter.logoutPendingTitle'),
      t('syncCenter.logoutPendingBody', { count: unsynced }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('syncCenter.syncBeforeLogout'), onPress: () => router.push('/sync-status') },
        { text: t('syncCenter.logoutAnyway'), style: 'destructive', onPress: () => void performLogout() }
      ]
    );
  };

  return <Screen>
    <Text style={styles.title}>{t('navigation.more')}</Text>
    <Nav label={`${t('syncCenter.title')} · ${unsynced}`} onPress={() => router.push('/sync-status')} />
    <Nav label={t('management.activePlant')} onPress={() => router.push('/plant-context')} />
    <Nav label={t('management.masters')} onPress={() => router.push('/masters')} />
    <Nav label={t('reports.title')} onPress={() => router.push('/reports')} />
    <View style={styles.card}>
      <Text style={styles.section}>{t('language.changeTitle')}</Text>
      <Text style={styles.body}>{t('language.changeSubtitle')}</Text>
      <PrimaryButton label={t('common.change')} onPress={() => router.push('/language')} />
    </View>
    <View style={styles.card}>
      <Text style={styles.section}>{t('auth.account')}</Text>
      <Text style={styles.body}>{t('auth.logoutBody')}</Text>
      <PrimaryButton label={loggingOut ? t('auth.loggingOut') : t('auth.logout')} onPress={logout} disabled={loggingOut} />
    </View>
  </Screen>;
}

function Nav({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable style={styles.nav} onPress={onPress}><Text style={styles.navText}>{label}</Text><Text style={styles.arrow}>›</Text></Pressable>;
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  section: { color: colors.text, fontSize: 18, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
  nav: { minHeight: 56, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navText: { fontWeight: '800', color: colors.text },
  arrow: { fontSize: 24, color: colors.primary }
});
