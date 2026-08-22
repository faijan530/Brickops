import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { colors, radius, spacing } from '@/design-system/tokens';
import type { ReportType } from './api';
const reports: Array<{ type: ReportType; key: string }> = [{type:'production',key:'production'},{type:'inventory',key:'inventory'},{type:'sales',key:'sales'},{type:'financial',key:'financial'},{type:'expenses',key:'expenses'},{type:'customers',key:'customers'},{type:'vendors',key:'vendors'},{type:'labour',key:'labour'},{type:'cashiers',key:'cashiers'},{type:'purchases',key:'purchases'},{type:'collections',key:'collections'},{type:'vendor-payments',key:'vendorPayments'}];
export function ReportsHomeScreen(){ const {t}=useTranslation(); return <Screen><Text style={styles.title}>{t('reports.title')}</Text><Text style={styles.subtitle}>{t('reports.currentMonth')}</Text>{reports.map((item)=><Pressable key={item.type} style={styles.row} onPress={()=>router.push({pathname:'/reports/[type]',params:{type:item.type}})}><Text style={styles.label}>{t(`reports.${item.key}`)}</Text><Text style={styles.arrow}>›</Text></Pressable>)}</Screen>; }
const styles=StyleSheet.create({title:{color:colors.text,fontSize:28,fontWeight:'900'},subtitle:{color:colors.textMuted},row:{minHeight:56,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,paddingHorizontal:spacing.lg,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},label:{color:colors.text,fontWeight:'800'},arrow:{color:colors.primary,fontSize:24}});
