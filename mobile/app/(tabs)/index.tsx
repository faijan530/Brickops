import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/design-system/components/Screen';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { colors, radius, spacing } from '@/design-system/tokens';
import { useConnectivity } from '@/core/connectivity/network';
import { useAppStore } from '@/core/state/app-store';

export default function HomeScreen() {
  const network = useConnectivity();
  const sync = useAppStore((state) => state.sync);
  const online = network.isConnected && network.isInternetReachable !== false;

  return (
    <Screen>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>BrickOps</Text>
          <Text style={styles.title}>Mobile foundation</Text>
        </View>
        <StatusBadge label={online ? 'Online' : 'Offline'} tone={online ? 'success' : 'warning'} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>AND-00 ready for module development</Text>
        <Text style={styles.body}>
          React Native shell, secure storage, encrypted SQLite, API/error foundation, connectivity, query state and mobile design tokens are wired.
        </Text>
      </View>

      <View style={styles.row}>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{sync.pending}</Text>
          <Text style={styles.metricLabel}>Waiting to sync</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{sync.needsAttention}</Text>
          <Text style={styles.metricLabel}>Needs attention</Text>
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
