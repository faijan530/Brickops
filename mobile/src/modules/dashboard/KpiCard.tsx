import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/design-system/tokens';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { useAppStore } from '@/core/state/app-store';
import type { DashboardCardModel } from './model';

export function KpiCard({ card, label }: { card: DashboardCardModel; label: string }) {
  const locale = useAppStore((state) => state.locale) ?? 'en-IN';
  return <View style={styles.card}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{card.money ? formatCurrencyINR(card.value, locale) : formatNumber(card.value, locale)}</Text>{card.secondary ? <Text style={styles.secondary}>{card.secondary}</Text> : null}</View>;
}
const styles = StyleSheet.create({ card: { width: '48%', minHeight: 112, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs }, label: { color: colors.textMuted, fontSize: 13, fontWeight: '700' }, value: { color: colors.text, fontSize: 20, fontWeight: '900' }, secondary: { color: colors.textMuted, fontSize: 12 } });
