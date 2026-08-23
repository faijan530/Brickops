import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { readReadCache, writeReadCache, type CachedRead } from '@/core/storage/read-cache';
import { Screen } from '@/design-system/components/Screen';
import { TextField } from '@/design-system/components/TextField';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { colors, radius, spacing } from '@/design-system/tokens';
import { dashboardApi, type DashboardOverview, type DashboardPeriod } from './api';
import { buildDashboardCards, isValidCustomPeriod, orderDashboardCards } from './model';
import { KpiCard } from './KpiCard';

const periods: DashboardPeriod[] = ['TODAY', 'MTD', 'YTD', 'CUSTOM'];

export function DashboardHomeScreen() {
  const { t } = useTranslation(); const activePlantId = useAppStore((state) => state.activePlantId);
  const user = useAuthAccessStore((state) => state.user); const accessMode = useAuthAccessStore((state) => state.mode);
  const [period, setPeriod] = useState<DashboardPeriod>('TODAY'); const [dateFrom, setDateFrom] = useState(''); const [dateTo, setDateTo] = useState('');
  const [cached, setCached] = useState<CachedRead<DashboardOverview> | null>(null);
  const params = useMemo(() => ({ ...(activePlantId ? { plantId: activePlantId } : {}), period, ...(period === 'CUSTOM' ? { dateFrom, dateTo } : {}) }), [activePlantId, period, dateFrom, dateTo]);
  const valid = isValidCustomPeriod(period, dateFrom, dateTo);
  const cacheKey = `dashboard:overview:${user?.tenantId ?? 'none'}:${user?.id ?? 'none'}:${activePlantId ?? 'all'}:${period}:${dateFrom}:${dateTo}`;
  const query = useQuery({ queryKey: ['dashboard','overview',params], queryFn: () => dashboardApi.overview(params), enabled: valid && accessMode === 'OPERATIONAL' });
  const actions = useQuery({ queryKey: ['dashboard','actions',params], queryFn: () => dashboardApi.actionItems(params), enabled: valid && accessMode === 'OPERATIONAL' });

  useEffect(() => { if (user) void readReadCache<DashboardOverview>(cacheKey, user.tenantId, user.id).then(setCached); }, [cacheKey, user]);
  useEffect(() => { if (query.data && user) void writeReadCache({ key: cacheKey, tenantId: user.tenantId, userId: user.id, plantId: activePlantId, data: query.data }).then(() => setCached({ data: query.data, updatedAt: new Date().toISOString() })); }, [query.data, user, cacheKey, activePlantId]);

  const overview = query.data ?? cached?.data;
  const cards = overview ? orderDashboardCards(buildDashboardCards(overview), user?.role.name) : [];
  const attentionCount = actions.data ? actions.data.lowStock.length + actions.data.alerts.length + actions.data.labourOutstanding.length + actions.data.customerDue.length + actions.data.vendorPayable.length : 0;
  return <Screen>
    <View style={styles.header}><View><Text style={styles.title}>{t('dashboard.title')}</Text><Text style={styles.subtitle}>{user?.fullName ?? ''}</Text></View>{accessMode === 'OFFLINE_LAST_VERIFIED' || (!query.data && cached) ? <StatusBadge label={t('sync.offline')} tone="warning" /> : null}</View>
    <View style={styles.periods}>{periods.map((item) => <Pressable key={item} onPress={() => setPeriod(item)} style={[styles.period, period === item && styles.periodSelected]}><Text style={period === item ? styles.periodSelectedText : styles.periodText}>{t(`dashboard.${item.toLowerCase()}`)}</Text></Pressable>)}</View>
    {period === 'CUSTOM' ? <View style={styles.custom}><TextField label={t('dashboard.from')} value={dateFrom} onChangeText={setDateFrom} /><TextField label={t('dashboard.to')} value={dateTo} onChangeText={setDateTo} /></View> : null}
    {!query.data && cached ? <Text style={styles.cached}>{t('dashboard.cached', { time: new Date(cached.updatedAt).toLocaleTimeString() })}</Text> : null}
    {query.isError && !overview ? <Text style={styles.error}>{t('dashboard.loadFailed')}</Text> : null}
    <View style={styles.grid}>{cards.map((card) => <KpiCard key={card.key} card={card} label={t(`dashboard.${card.key}`)} />)}</View>
    <View style={styles.row}><Pressable style={styles.actionCard} onPress={() => router.push('/action-centre')}><Text style={styles.actionTitle}>{t('dashboard.actionCentre')}</Text><Text style={styles.actionValue}>{attentionCount || '—'}</Text></Pressable><Pressable style={styles.actionCard} onPress={() => router.push('/reports')}><Text style={styles.actionTitle}>{t('dashboard.reports')}</Text><Text style={styles.actionValue}>›</Text></Pressable></View>
    <Text style={styles.section}>{t('dashboard.quickActions')}</Text>
    <View style={styles.quick}><Pressable style={styles.quickButton} onPress={() => router.push('/(tabs)/operations')}><Text style={styles.quickText}>{t('dashboard.recordProduction')}</Text></Pressable><Pressable style={styles.quickButton} onPress={() => router.push('/(tabs)/operations')}><Text style={styles.quickText}>{t('dashboard.newSale')}</Text></Pressable><Pressable style={styles.quickButton} onPress={() => router.push('/(tabs)/accounts')}><Text style={styles.quickText}>{t('dashboard.customerPayment')}</Text></Pressable><Pressable style={styles.quickButton} onPress={() => router.push('/(tabs)/accounts')}><Text style={styles.quickText}>{t('dashboard.addExpense')}</Text></Pressable></View>
  </Screen>;
}
const styles = StyleSheet.create({ header:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start'},title:{color:colors.text,fontSize:28,fontWeight:'900'},subtitle:{color:colors.textMuted,marginTop:3},periods:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},period:{minHeight:44,paddingHorizontal:spacing.md,borderWidth:1,borderColor:colors.border,borderRadius:999,alignItems:'center',justifyContent:'center'},periodSelected:{backgroundColor:colors.primary,borderColor:colors.primary},periodText:{color:colors.textMuted,fontWeight:'700'},periodSelectedText:{color:'#FFF',fontWeight:'800'},custom:{gap:spacing.sm},cached:{color:colors.warning,fontSize:13},error:{color:colors.danger},grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:spacing.sm},row:{flexDirection:'row',gap:spacing.sm},actionCard:{flex:1,minHeight:90,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.lg,padding:spacing.md,justifyContent:'space-between'},actionTitle:{color:colors.textMuted,fontWeight:'700'},actionValue:{color:colors.primary,fontSize:24,fontWeight:'900'},section:{color:colors.text,fontSize:18,fontWeight:'900'},quick:{flexDirection:'row',flexWrap:'wrap',gap:spacing.sm},quickButton:{minHeight:48,paddingHorizontal:spacing.md,borderRadius:radius.md,backgroundColor:colors.primarySoft,justifyContent:'center'},quickText:{color:colors.primary,fontWeight:'800'} });
