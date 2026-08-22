import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';

export default function OperationsScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text style={styles.title}>{t('navigation.operations')}</Text>
      <View style={styles.card}><Text style={styles.body}>{t('foundation.placeholder')}</Text></View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22 }
});
