import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { IconReceipt } from '@/design-system/components/BrickIcons';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { useAppStore } from '@/core/state/app-store';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { managementApi, type MasterRow } from '@/modules/management/api';
import { formatCurrencyINR, formatDate, formatNumber } from '@/core/i18n';
import { salesApi, type Sale } from './api';
import { downloadAndShareInvoice } from './invoice-file';

export function SaleDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const [msg, setMsg] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const bricks = useDurableOptions<MasterRow[]>({ namespace: 'sales:bricks', queryKey: ['masters', 'bricks'], queryFn: managementApi.bricks, empty: [] });
  const q = useQuery({
    queryKey: ['sales', 'detail', id],
    queryFn: async () => {
      try { return await salesApi.get(id!); }
      catch (err) { try { return await salesApi.invoice(id!) as Sale; } catch { throw err; } }
    },
    enabled: Boolean(id)
  });
  const sale = q.data;
  const isMaterialSale = useMemo(() => Boolean(sale?.items?.some((item) => item.itemType === 'MATERIAL' || item.materialId)), [sale?.items]);

  const share = async () => {
    if (!sale) return;
    setSharing(true);
    try { await downloadAndShareInvoice(sale.id, sale.invoiceNumber); setMsg(t('sales.shared', { defaultValue: 'Invoice ready to share.' })); }
    catch { setMsg(t('sales.shareFailed', { defaultValue: 'Invoice PDF could not be downloaded/shared.' })); }
    finally { setSharing(false); }
  };

  const cancelConfirmed = async () => {
    if (!sale) return;
    try { await salesApi.cancel(sale.id, Crypto.randomUUID()); await qc.invalidateQueries(); setMsg(t('sales.cancelled', { defaultValue: 'Sale cancelled.' })); }
    catch { setMsg(t('sales.cancelFailed', { defaultValue: 'Sale could not be cancelled. Reverse active payments/advance settlements first if applicable.' })); }
  };

  const confirmCancel = () => {
    if (!sale) return;
    Alert.alert(
      t('sales.cancelSale', { defaultValue: 'Cancel / reverse sale' }),
      'This reverses the sale and its server-managed inventory and financial effects. Continue only if this sale must be cancelled.',
      [{ text: t('common.cancel', { defaultValue: 'Cancel' }), style: 'cancel' }, { text: 'Cancel sale', style: 'destructive', onPress: () => void cancelConfirmed() }]
    );
  };

  const statusLabel = sale?.salesStatus === 'CANCELLED' ? 'CANCELLED' : sale?.paymentStatus?.toUpperCase() || 'DUE';
  const statusKind: 'success'|'warning'|'info'|'danger'|'neutral' = sale?.salesStatus === 'CANCELLED' ? 'danger' : statusLabel === 'PAID' ? 'success' : statusLabel === 'PARTIAL' ? 'info' : statusLabel === 'DUE' ? 'warning' : 'neutral';

  return <Screen style={styles.safe} contentStyle={styles.content} scroll={true}>
    <BrickScreenHeader title={sale?.invoiceNumber ?? 'Sale details'} subtitle={(sale?.customer?.name || sale?.customerName) ? `Customer: ${sale.customer?.name || sale.customerName}` : 'Invoice breakdown & transaction details'} showBack={true} delay={0} />
    <View style={styles.body}>
      {q.isLoading ? <><SkeletonBox height={140} borderRadius={16} /><SkeletonBox height={120} borderRadius={16} /></> : null}
      {q.isError ? <View style={styles.error}><Text style={styles.errorText}>Unable to load this sale.</Text></View> : null}
      {sale ? <>
        <MotionView delay={20} duration={240} translateY={6}><View style={styles.card}>
          <View style={styles.rowBetween}><View style={styles.flex}><Text style={styles.eyebrow}>Customer</Text><Text style={styles.customer}>{sale.customer?.name || sale.customerName || sale.customerId}</Text>{(sale.customer?.mobile || sale.customerMobile) ? <Text style={styles.muted}>+91 {sale.customer?.mobile || sale.customerMobile}</Text> : null}</View><View style={styles.badges}><StatusBadge tone={statusKind} label={statusLabel} /><Text style={styles.typeBadge}>{isMaterialSale ? 'MATERIAL SALE' : 'BRICK SALE'} · {sale.invoiceType}</Text></View></View>
          <View style={styles.divider} /><View style={styles.rowBetween}><Metric label="Total amount" value={formatCurrencyINR(Number(sale.totalAmount), locale)} /><Metric label="Due amount" value={formatCurrencyINR(Number(sale.dueAmount), locale)} danger={Number(sale.dueAmount) > 0} /></View>
          <Text style={styles.date}>Date: {formatDate(sale.salesDate, locale)}</Text>
        </View></MotionView>

        <MotionView delay={40} duration={260} translateY={8}><View style={styles.card}><Text style={styles.sectionTitle}>Items</Text>
          {(sale.items ?? []).map((item, index) => {
            const material = item.itemType === 'MATERIAL' || Boolean(item.materialId);
            const name = item.itemNameSnapshot || item.itemName || item.brickSize?.name || bricks.data.find((b) => b.id === item.brickSizeId)?.name || (material ? 'Purchased material' : 'Brick item');
            const unit = material ? (item.unitCodeSnapshot || item.unitCode || 'unit') : 'bricks';
            return <View key={item.id ?? `item-${index}`} style={[styles.item, index > 0 && styles.itemBorder]}><View style={styles.flex}><Text style={styles.itemName}>{name}</Text><Text style={styles.muted}>{formatNumber(Number(item.quantity), locale)} {unit} × {formatCurrencyINR(Number(item.rate), locale)}</Text>{material && item.costTrustedSnapshot && item.costAmountSnapshot != null ? <Text style={styles.cost}>COGS snapshot: {formatCurrencyINR(Number(item.costAmountSnapshot), locale)}</Text> : null}</View><Text style={styles.itemAmount}>{formatCurrencyINR(Number(item.amount), locale)}</Text></View>;
          })}
        </View></MotionView>

        {msg ? <View style={styles.message}><Text style={styles.messageText}>{msg}</Text></View> : null}
        <MotionView delay={60} duration={280} translateY={10}><View style={styles.actions}><PressableMotion scaleOnPress={0.98} style={styles.share} onPress={() => void share()} disabled={sharing}><IconReceipt size={20} color="#FFFFFF" /><Text style={styles.shareText}>{sharing ? 'Generating PDF...' : 'Share invoice PDF'}</Text></PressableMotion>{sale.salesStatus !== 'CANCELLED' ? <PressableMotion scaleOnPress={0.98} style={styles.cancel} onPress={confirmCancel}><Text style={styles.cancelText}>Cancel / reverse sale</Text></PressableMotion> : null}</View></MotionView>
      </> : null}
    </View>
  </Screen>;
}

function Metric({ label, value, danger }: { label: string; value: string; danger?: boolean }) { return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={[styles.metricValue, danger && styles.danger]}>{value}</Text></View>; }

const styles = StyleSheet.create({
  safe:{backgroundColor:'#C8EAD9'}, content:{padding:0,backgroundColor:'#F8F9FA',flexGrow:1}, body:{paddingHorizontal:18,paddingTop:16,paddingBottom:36,gap:14},
  card:{backgroundColor:'#FFF',borderRadius:16,borderWidth:1,borderColor:'#ECEEF2',padding:16,gap:10}, rowBetween:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:12}, flex:{flex:1}, badges:{alignItems:'flex-end',gap:6}, eyebrow:{fontSize:11,fontWeight:'600',color:'#64748B',textTransform:'uppercase'}, customer:{fontSize:18,fontWeight:'800',color:'#0F172A'}, muted:{fontSize:12.5,color:'#64748B'}, typeBadge:{fontSize:10,fontWeight:'700',color:'#475569',backgroundColor:'#F1F5F9',paddingHorizontal:7,paddingVertical:3,borderRadius:6,overflow:'hidden'}, divider:{height:1,backgroundColor:'#F1F5F9'}, metric:{flex:1}, metricLabel:{fontSize:12,color:'#64748B'}, metricValue:{fontSize:19,fontWeight:'800',color:'#0F172A'}, danger:{color:'#EA580C'}, date:{fontSize:12,color:'#64748B'},
  sectionTitle:{fontSize:15,fontWeight:'700',color:'#0F172A'}, item:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingVertical:5}, itemBorder:{borderTopWidth:1,borderTopColor:'#F1F5F9',paddingTop:11}, itemName:{fontSize:14.5,fontWeight:'700',color:'#0F172A'}, itemAmount:{fontSize:15,fontWeight:'700',color:'#0F172A'}, cost:{fontSize:11,color:'#475569',marginTop:2},
  actions:{gap:10}, share:{backgroundColor:'#079447',height:48,borderRadius:14,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}, shareText:{fontSize:15,fontWeight:'700',color:'#FFF'}, cancel:{backgroundColor:'#FFF',borderWidth:1,borderColor:'#FECDD3',height:46,borderRadius:14,alignItems:'center',justifyContent:'center'}, cancelText:{fontSize:14,fontWeight:'700',color:'#E11D48'}, message:{backgroundColor:'#EFF6FF',borderRadius:10,padding:11,borderWidth:1,borderColor:'#BFDBFE'}, messageText:{fontSize:13,fontWeight:'600',color:'#1D4ED8',textAlign:'center'}, error:{backgroundColor:'#FEF2F2',borderColor:'#FCA5A5',borderWidth:1,borderRadius:12,padding:12}, errorText:{color:'#B91C1C'}
});
