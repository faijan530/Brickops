import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { dashboardApi } from './api';

export function ActionCentreScreen() {
  const { t } = useTranslation(); const plantId = useAppStore((s) => s.activePlantId); const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const query = useQuery({ queryKey: ['dashboard','actions',plantId], queryFn: () => dashboardApi.actionItems({ ...(plantId ? { plantId } : {}), period: 'TODAY' }) });
  const data = query.data;
  return <Screen><Text style={styles.title}>{t('dashboard.actionCentre')}</Text>{!data ? <Text style={styles.body}>{query.isError ? t('dashboard.loadFailed') : t('foundation.starting')}</Text> : <>
    {data.alerts.map((item) => <View key={`a-${item.id}`} style={styles.card}><Text style={styles.critical}>{item.severity}</Text><Text style={styles.cardTitle}>{item.message}</Text></View>)}
    {data.lowStock.map((item) => <View key={`s-${item.id}`} style={styles.card}><Text style={styles.cardTitle}>{item.material.name}</Text><Text style={styles.body}>{formatNumber(item.currentQuantity, locale)} {item.unit.code}</Text></View>)}
    {data.labourOutstanding.slice(0,5).map((item) => <View key={`l-${item.labour.id}-${item.plant.id}`} style={styles.card}><Text style={styles.cardTitle}>{item.labour.name}</Text><Text style={styles.body}>{t('dashboard.labourOutstanding')}: {formatCurrencyINR(item.currentOutstanding, locale)}</Text></View>)}
    {data.customerDue.slice(0,5).map((item) => <View key={`c-${item.customer.id}`} style={styles.card}><Text style={styles.cardTitle}>{item.customer.name}</Text><Text style={styles.body}>{t('dashboard.customerDue')}: {formatCurrencyINR(item.amount, locale)}</Text></View>)}
    {data.vendorPayable.slice(0,5).map((item) => <View key={`v-${item.vendor.id}`} style={styles.card}><Text style={styles.cardTitle}>{item.vendor.name}</Text><Text style={styles.body}>{t('dashboard.vendorPayable')}: {formatCurrencyINR(item.amount, locale)}</Text></View>)}
    {data.alerts.length + data.lowStock.length + data.customerDue.length + data.vendorPayable.length + data.labourOutstanding.length === 0 ? <Text style={styles.body}>{t('dashboard.noAttention')}</Text> : null}
  </>}</Screen>;
}
const styles = StyleSheet.create({ title: { color: colors.text, fontSize: 28, fontWeight: '900' }, card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.xs }, cardTitle: { color: colors.text, fontWeight: '800' }, body: { color: colors.textMuted, lineHeight: 22 }, critical: { color: colors.danger, fontWeight: '900', fontSize: 12 } });
