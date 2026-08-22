import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';
import { reportsApi, type ReportType } from './api';

function rows(value: unknown, prefix = ''): Array<[string,string]> {
  if (value == null) return [];
  if (typeof value !== 'object') return [[prefix || 'value', String(value)]];
  if (Array.isArray(value)) return value.slice(0,20).flatMap((item,index)=>rows(item, `${prefix}${prefix?'.':''}${index+1}`));
  return Object.entries(value as Record<string,unknown>).flatMap(([key,item])=> typeof item === 'object' && item !== null ? rows(item, `${prefix}${prefix?'.':''}${key}`) : [[`${prefix}${prefix?'.':''}${key}`, String(item ?? '')] as [string,string]]).slice(0,120);
}
export function ReportDetailScreen(){ const {t}=useTranslation(); const {type}=useLocalSearchParams<{type:string}>(); const plantId=useAppStore((s)=>s.activePlantId); const reportType=(type||'sales') as ReportType; const query=useQuery({queryKey:['reports',reportType,plantId],queryFn:()=>reportsApi.get(reportType,plantId)}); const values=rows(query.data); return <Screen><Text style={styles.title}>{t(`reports.${reportType==='vendor-payments'?'vendorPayments':reportType}`)}</Text>{query.isError?<Text style={styles.error}>{t('reports.loadFailed')}</Text>:values.length===0?<Text style={styles.body}>{query.isLoading?t('foundation.starting'):t('reports.empty')}</Text>:values.map(([key,value],index)=><View key={`${key}-${index}`} style={styles.row}><Text style={styles.key}>{key.replace(/[._]/g,' ')}</Text><Text selectable style={styles.value}>{value}</Text></View>)}</Screen>; }
const styles=StyleSheet.create({title:{color:colors.text,fontSize:26,fontWeight:'900'},row:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.sm,padding:spacing.md,gap:spacing.xs},key:{color:colors.textMuted,fontSize:12,textTransform:'capitalize'},value:{color:colors.text,fontWeight:'700'},body:{color:colors.textMuted},error:{color:colors.danger}});
