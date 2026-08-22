import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { colors, radius, spacing } from '@/design-system/tokens';
import { useConnectivity } from '@/core/connectivity/network';
import { useAppStore } from '@/core/state/app-store';

export default function HomeScreen() {
  const { t } = useTranslation();
  const network = useConnectivity();
  const sync = useAppStore((state) => state.sync);
  const online = network.isConnected && network.isInternetReachable !== false;

  return (
    <Screen>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>BrickOps</Text>
          <Text style={styles.title}>{t('foundation.mobileTitle')}</Text>
        </View>
        <StatusBadge label={online ? t('sync.online') : t('sync.offline')} tone={online ? 'success' : 'warning'} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('foundation.readyTitle')}</Text>
        <Text style={styles.body}>{t('foundation.readyBody')}</Text>
      </View>

      <View style={styles.row}>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{sync.pending}</Text>
          <Text style={styles.metricLabel}>{t('foundation.waitingToSync')}</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{sync.needsAttention}</Text>
          <Text style={styles.metricLabel}>{t('foundation.needsAttention')}</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  eyebrow: { color: colors.primary, fontWeight: '800', fontSize: 14 },
  title: { color: colors.text, fontWeight: '800', fontSize: 28 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.sm },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: 'row', gap: spacing.md },
  metric: { flex: 1, minHeight: 96, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  metricValue: { fontSize: 24, fontWeight: '800', color: colors.text },
  metricLabel: { marginTop: spacing.xs, color: colors.textMuted, fontSize: 13 }
});
