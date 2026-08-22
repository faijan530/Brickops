import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';

export default function OperationsScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Operations</Text>
      <View style={styles.card}>
        <Text style={styles.body}>
          This destination is part of the AND-00 app shell. Business screens will be implemented in their owning BrickOps Android modules.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22 }
});
