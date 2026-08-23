import { useState } from 'react';
import * as Crypto from 'expo-crypto';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { colors, radius, spacing } from '@/design-system/tokens';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatNumber } from '@/core/i18n';
import { salesApi } from './api';
import { downloadAndShareInvoice } from './invoice-file';

export function SaleDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const q = useQuery({ queryKey: ['sales', 'detail', id], queryFn: () => salesApi.get(id!), enabled: Boolean(id) });
  const [msg, setMsg] = useState<string | null>(null);
  const sale = q.data;

  const share = async () => {
    if (!sale) return;
    try {
      await downloadAndShareInvoice(sale.id, sale.invoiceNumber);
      setMsg(t('sales.shared'));
    } catch {
      setMsg(t('sales.shareFailed'));
    }
  };

  const cancelConfirmed = async () => {
    if (!sale) return;
    try {
      await salesApi.cancel(sale.id, Crypto.randomUUID());
      await qc.invalidateQueries();
      setMsg(t('sales.cancelled'));
    } catch {
      setMsg(t('sales.cancelFailed'));
    }
  };

  const confirmCancel = () => {
    if (!sale) return;
    Alert.alert(t('sales.cancelSale'), t('sales.cancelConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('sales.cancelSale'), style: 'destructive', onPress: () => void cancelConfirmed() }
    ]);
  };

  return (
    <Screen>
      <Text style={s.title}>{sale?.invoiceNumber ?? t('sales.saleDetail')}</Text>
      {sale ? (
        <>
          <View style={s.hero}>
            <Text style={s.name}>{sale.customer?.name}</Text>
            <Text style={s.total}>{formatCurrencyINR(Number(sale.totalAmount), locale)}</Text>
            <Text style={s.body}>
              {t('sales.due')}: {formatCurrencyINR(Number(sale.dueAmount), locale)} · {sale.invoiceType}
            </Text>
          </View>
          {sale.items?.map((i) => (
            <View key={i.id} style={s.card}>
              <Text style={s.name}>{i.brickSize?.name ?? i.brickSizeId}</Text>
              <Text style={s.body}>
                {formatNumber(Number(i.quantity), locale)} × {formatCurrencyINR(Number(i.rate), locale)} = {formatCurrencyINR(Number(i.amount), locale)}
              </Text>
            </View>
          ))}
          <PrimaryButton label={t('sales.shareInvoice')} onPress={() => void share()} />
          {sale.salesStatus !== 'CANCELLED' ? <PrimaryButton label={t('sales.cancelSale')} onPress={confirmCancel} /> : null}
        </>
      ) : null}
      {msg ? <Text style={s.msg}>{msg}</Text> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '900', color: colors.text },
  hero: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg },
  name: { fontWeight: '800', color: colors.text },
  total: { fontSize: 24, fontWeight: '900', color: colors.text, marginTop: spacing.sm },
  body: { color: colors.textMuted, marginTop: 3 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md },
  msg: { color: colors.info }
});
