import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/design-system/components/Screen';
import { colors, spacing } from '@/design-system/tokens';

type Props = PropsWithChildren<{ title: string; subtitle: string }>;

export function AuthShell({ title, subtitle, children }: Props) {
  return (
    <Screen>
      <View style={styles.container}>
        <View style={styles.brand}><Text style={styles.brandText}>BrickOps</Text></View>
        <View style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {children}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', gap: spacing.xl, paddingVertical: spacing.xl },
  brand: { alignSelf: 'flex-start', backgroundColor: colors.primarySoft, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: 12 },
  brandText: { color: colors.primary, fontWeight: '900', fontSize: 18 },
  heading: { gap: spacing.sm },
  title: { color: colors.text, fontSize: 30, lineHeight: 38, fontWeight: '900' },
  subtitle: { color: colors.textMuted, fontSize: 16, lineHeight: 24 }
});
