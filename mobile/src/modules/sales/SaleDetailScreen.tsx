import React, { useState } from 'react';
import * as Crypto from 'expo-crypto';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconReceipt,
} from '@/design-system/components/BrickIcons';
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

  const bricks = useDurableOptions<MasterRow[]>({
    namespace: 'sales:bricks',
    queryKey: ['masters', 'bricks'],
    queryFn: managementApi.bricks,
    empty: [],
  });

  const q = useQuery({
    queryKey: ['sales', 'detail', id],
    queryFn: async () => {
      try {
        return await salesApi.get(id!);
      } catch (err) {
        try {
          const inv = await salesApi.invoice(id!);
          return inv as Sale;
        } catch {
          throw err;
        }
      }
    },
    enabled: Boolean(id),
  });

  const sale = q.data;

  const share = async () => {
    if (!sale) return;
    setSharing(true);
    try {
      await downloadAndShareInvoice(sale.id, sale.invoiceNumber);
      setMsg(t('sales.shared', { defaultValue: 'Invoice ready to share.' }));
    } catch {
      setMsg(t('sales.shareFailed', { defaultValue: 'Invoice PDF could not be downloaded/shared.' }));
    } finally {
      setSharing(false);
    }
  };

  const cancelConfirmed = async () => {
    if (!sale) return;
    try {
      await salesApi.cancel(sale.id, Crypto.randomUUID());
      await qc.invalidateQueries();
      setMsg(t('sales.cancelled', { defaultValue: 'Sale cancelled.' }));
    } catch {
      setMsg(t('sales.cancelFailed', { defaultValue: 'Sale could not be cancelled.' }));
    }
  };

  const confirmCancel = () => {
    if (!sale) return;
    Alert.alert(
      t('sales.cancelSale', { defaultValue: 'Cancel / reverse sale' }),
      t('sales.cancelConfirm', {
        defaultValue:
          'This reverses the sale and its server-managed stock and financial effects. Continue only if this sale must be cancelled.',
      }),
      [
        { text: t('common.cancel', { defaultValue: 'Cancel' }), style: 'cancel' },
        {
          text: t('sales.cancelSale', { defaultValue: 'Cancel sale' }),
          style: 'destructive',
          onPress: () => void cancelConfirmed(),
        },
      ]
    );
  };

  const getStatusKind = (
    paymentStatus?: string,
    salesStatus?: string
  ): 'success' | 'warning' | 'info' | 'danger' | 'neutral' => {
    if (salesStatus === 'CANCELLED') return 'danger';
    const s = paymentStatus?.toUpperCase();
    if (s === 'PAID') return 'success';
    if (s === 'DUE') return 'warning';
    if (s === 'PARTIAL') return 'info';
    return 'neutral';
  };

  const statusKind = sale
    ? getStatusKind(sale.paymentStatus, sale.salesStatus)
    : 'neutral';
  const statusLabel =
    sale?.salesStatus === 'CANCELLED'
      ? 'CANCELLED'
      : sale?.paymentStatus?.toUpperCase() || 'DUE';

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      scroll={true}
    >
      {/* Curved Mint Header */}
      <BrickScreenHeader
        title={sale?.invoiceNumber ?? t('sales.saleDetail', { defaultValue: 'Sale details' })}
        subtitle={
          (sale?.customer?.name || sale?.customerName)
            ? `Customer: ${sale.customer?.name || sale.customerName}`
            : 'Invoice breakdown & transaction details'
        }
        showBack={true}
        delay={0}
      />

      {/* Main Content Body */}
      <View style={styles.bodyContainer}>
        {q.isLoading ? (
          <View style={styles.loadingContainer}>
            <SkeletonBox height={140} borderRadius={16} />
            <SkeletonBox height={120} borderRadius={16} />
          </View>
        ) : sale ? (
          <>
            {/* 1. Hero Invoice Summary Card */}
            <MotionView delay={20} duration={240} translateY={6}>
              <View style={styles.heroCard}>
                <View style={styles.heroTopRow}>
                  <View style={styles.customerBlock}>
                    <Text style={styles.customerLabel}>Customer</Text>
                    <Text style={styles.customerName} numberOfLines={1}>
                      {sale.customer?.name || sale.customerName || sale.customerId}
                    </Text>
                    {(sale.customer?.mobile || sale.customerMobile) ? (
                      <Text style={styles.customerMobile}>
                        +91 {sale.customer?.mobile || sale.customerMobile}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.badgeWrapper}>
                    <StatusBadge tone={statusKind} label={statusLabel} />
                    <View style={styles.typeTag}>
                      <Text style={styles.typeTagText}>{sale.invoiceType}</Text>
                    </View>
                  </View>
                </View>

                {/* Divider */}
                <View style={styles.heroDivider} />

                {/* Total & Due Financial Breakdown */}
                <View style={styles.heroFinancialRow}>
                  <View style={styles.financialCol}>
                    <Text style={styles.financialLabel}>Total amount</Text>
                    <Text style={styles.totalAmountText}>
                      {formatCurrencyINR(Number(sale.totalAmount), locale)}
                    </Text>
                  </View>
                  <View style={styles.financialCol}>
                    <Text style={styles.financialLabel}>
                      {t('sales.due', { defaultValue: 'Due amount' })}
                    </Text>
                    <Text
                      style={[
                        styles.dueAmountText,
                        {
                          color:
                            Number(sale.dueAmount) > 0 ? '#EA580C' : '#059669',
                        },
                      ]}
                    >
                      {formatCurrencyINR(Number(sale.dueAmount), locale)}
                    </Text>
                  </View>
                </View>

                {sale.salesDate ? (
                  <View style={styles.dateRow}>
                    <Text style={styles.dateLabel}>Date:</Text>
                    <Text style={styles.dateValue}>
                      {formatDate(sale.salesDate, locale)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </MotionView>

            {/* 2. Items Breakdown Card */}
            <MotionView delay={40} duration={260} translateY={8}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Itemized items</Text>
                <View style={styles.itemsList}>
                  {sale.items?.map((item, index) => {
                    const brickSizeName =
                      item.brickSize?.name ||
                      item.itemName ||
                      bricks.data.find((b) => b.id === item.brickSizeId)?.name ||
                      item.brickSizeId ||
                      'Brick item';

                    return (
                      <View
                        key={item.id ?? `item-${index}`}
                        style={[
                          styles.itemRow,
                          index > 0 && styles.itemRowBorder,
                        ]}
                      >
                        <View style={styles.itemMain}>
                          <Text style={styles.itemName}>{brickSizeName}</Text>
                          <Text style={styles.itemCalculation}>
                            {formatNumber(Number(item.quantity), locale)} units ×{' '}
                            {formatCurrencyINR(Number(item.rate), locale)}
                          </Text>
                        </View>
                        <Text style={styles.itemAmount}>
                          {formatCurrencyINR(Number(item.amount), locale)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </MotionView>

            {/* Feedback Message */}
            {msg ? (
              <MotionView delay={10} duration={200}>
                <View style={styles.msgBanner}>
                  <Text style={styles.msgText}>{msg}</Text>
                </View>
              </MotionView>
            ) : null}

            {/* 3. Action Buttons */}
            <MotionView delay={60} duration={280} translateY={10}>
              <View style={styles.actionsContainer}>
                {/* Share Invoice PDF Button */}
                <PressableMotion
                  scaleOnPress={0.98}
                  style={styles.shareBtn}
                  onPress={() => void share()}
                  disabled={sharing}
                >
                  <IconReceipt size={20} color="#FFFFFF" />
                  <Text style={styles.shareBtnText}>
                    {sharing
                      ? 'Generating PDF...'
                      : t('sales.shareInvoice', { defaultValue: 'Share invoice PDF' })}
                  </Text>
                </PressableMotion>

                {/* Cancel / Reverse Sale Button */}
                {sale.salesStatus !== 'CANCELLED' ? (
                  <PressableMotion
                    scaleOnPress={0.98}
                    style={styles.cancelBtn}
                    onPress={confirmCancel}
                  >
                    <Text style={styles.cancelBtnText}>
                      {t('sales.cancelSale', { defaultValue: 'Cancel / reverse sale' })}
                    </Text>
                  </PressableMotion>
                ) : null}
              </View>
            </MotionView>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
  },
  bodyContainer: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 14,
  },

  /* Hero Card */
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  customerBlock: {
    flex: 1,
    paddingRight: 8,
  },
  customerLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  customerName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  customerMobile: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  badgeWrapper: {
    alignItems: 'flex-end',
    gap: 6,
  },
  typeTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  heroDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  heroFinancialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  financialCol: {
    flex: 1,
  },
  financialLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    marginBottom: 2,
  },
  totalAmountText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  dueAmountText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  dateLabel: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  dateValue: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },

  /* Section Card */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
    letterSpacing: -0.2,
  },
  itemsList: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  itemRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  itemMain: {
    flex: 1,
    paddingRight: 8,
  },
  itemName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  itemCalculation: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
  },
  itemAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },

  /* Actions Container */
  actionsContainer: {
    gap: 10,
    marginTop: 4,
  },
  shareBtn: {
    backgroundColor: '#079447',
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#079447',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  shareBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECDD3',
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E11D48',
  },

  /* Message Banner */
  msgBanner: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  msgText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1D4ED8',
    textAlign: 'center',
  },

  /* Loading */
  loadingContainer: {
    gap: 12,
  },
});
