import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';

export default function People() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text style={styles.title}>{t('navigation.people')}</Text>
      <Row label={t('customers.title')} href="/customers" />
      <Row label={t('management.staff')} href="/staff" />
    </Screen>
  );
}

function Row({ label, href }: { label: string; href: '/customers' | '/staff' }) {
  return (
    <Pressable style={styles.row} onPress={() => router.push(href)}>
      <Text style={styles.label}>{label}</Text><Text style={styles.arrow}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '900', color: colors.text },
  row: { minHeight: 56, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontWeight: '800', color: colors.text }, arrow: { fontSize: 24, color: colors.primary }
});
