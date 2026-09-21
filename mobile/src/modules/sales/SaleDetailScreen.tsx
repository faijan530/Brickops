import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { IconReceipt } from '@/design-system/components/BrickIcons';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { SkeletonBox } from '@/design-system/components/BrickSkeleton';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { managementApi, type MasterRow } from '@/modules/management/api';
import { formatCurrencyINR, formatDate, formatNumber } from '@/core/i18n';
import { customerCommunicationApi } from '@/modules/customer-communication/api';
import { MobileShareComposer } from '@/modules/customer-communication/MobileShareComposer';
import {
  buildInvoiceShareMessage,
  openWhatsAppMessage,
  shareAuthenticatedPdf,
} from '@/modules/customer-communication/share';
import { salesApi, type Sale } from './api';

type SnapshotLine = {
  itemName?: string;
  itemNameSnapshot?: string;
  hsnCode?: string | null;
  taxability?: string;
  quantity?: string | number;
  rate?: string | number;
  lineAmount?: string | number;
  taxableValue?: string | number;
  gstRate?: string | number;
  cgstAmount?: string | number;
  sgstAmount?: string | number;
  igstAmount?: string | number;
  taxAmount?: string | number;
};

function money(value: unknown, locale: string) {
  return formatCurrencyINR(Number(value ?? 0), locale);
}

function documentLabel(type?: string) {
  if (type === 'TAX_INVOICE') return 'TAX INVOICE';
  if (type === 'BILL_OF_SUPPLY') return 'BILL OF SUPPLY';
  if (type === 'NON_GST_INVOICE') return 'NON-GST INVOICE';
  return null;
}

export function SaleDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';
  const user = useAuthAccessStore((s) => s.user);
  const canManageSales = user?.role.name === 'Owner' || user?.role.name === 'Manager';
  const [msg, setMsg] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState('');
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);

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
          return (await salesApi.invoice(id!)) as Sale;
        } catch {
          throw err;
        }
      }
    },
    enabled: Boolean(id),
  });
  const sale = q.data;
  const tax = sale?.taxSnapshot ?? null;
  const snapshotLines = (tax?.lines ?? []) as SnapshotLine[];
  const showTaxBreakdown = tax?.documentType === 'TAX_INVOICE';
  const showHsn = showTaxBreakdown || tax?.documentType === 'BILL_OF_SUPPLY';
  const showRegisteredDocumentIdentity = showTaxBreakdown || tax?.documentType === 'BILL_OF_SUPPLY';
  const isMaterialSale = useMemo(
    () => Boolean(sale?.items?.some((item) => item.itemType === 'MATERIAL' || item.materialId)),
    [sale?.items],
  );

  const prepareShare = async () => {
    if (!sale) return;
    setSharing(true);
    setShareError(null);
    setShareStatus(null);
    try {
      const tenant = await customerCommunicationApi.tenant();
      const baseMessage = buildInvoiceShareMessage({
        businessName: tenant.businessName,
        invoiceNumber: sale.invoiceNumber,
        customerName: sale.customer?.name || sale.customerName,
        totalAmount: sale.totalAmount,
      });
      setShareMessage(
        sale.salesStatus === 'CANCELLED'
          ? `CANCELLED / HISTORICAL DOCUMENT\n${baseMessage}\nThis sale has been cancelled.`
          : baseMessage,
      );
      setShareOpen(true);
    } catch (error: any) {
      setMsg(error?.userMessage ?? error?.message ?? 'Unable to prepare invoice sharing.');
    } finally {
      setSharing(false);
    }
  };

  const recordInvoiceShare = async () => {
    if (!sale) return;
    await customerCommunicationApi.recordShareStarted('INVOICE', sale.id).catch(() => undefined);
  };

  const sharePdf = async (_editedMessage: string) => {
    if (!sale) return;
    setSharing(true);
    setShareError(null);
    setShareStatus(null);
    try {
      const status = await shareAuthenticatedPdf({
        path: `/invoices/${sale.id}/pdf`,
        fileName: `${sale.invoiceNumber || `invoice-${sale.id}`}.pdf`,
        title: sale.invoiceNumber ? `Invoice ${sale.invoiceNumber}` : 'Invoice',
      });
      setShareStatus(status);
      await recordInvoiceShare();
    } catch (error: any) {
      setShareError(error?.userMessage ?? error?.message ?? 'Invoice PDF could not be downloaded/shared.');
    } finally {
      setSharing(false);
    }
  };

  const shareWhatsApp = async (editedMessage: string) => {
    if (!sale) return;
    setSharing(true);
    setShareError(null);
    setShareStatus(null);
    try {
      const status = await openWhatsAppMessage({
        message: editedMessage,
        mobile: sale.customer?.mobile || sale.customerMobile,
        title: sale.invoiceNumber ? `Invoice ${sale.invoiceNumber}` : 'Invoice',
      });
      setShareStatus(status);
      await recordInvoiceShare();
    } catch (error: any) {
      setShareError(error?.userMessage ?? error?.message ?? 'Unable to open WhatsApp sharing.');
    } finally {
      setSharing(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!sale) return;
    setCancelBusy(true);
    try {
      await salesApi.cancel(sale.id, Crypto.randomUUID());
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['sales'] }),
        qc.invalidateQueries({ queryKey: ['sale', sale.id] }),
        qc.refetchQueries({ queryKey: ['sale', sale.id] }),
        qc.invalidateQueries({ queryKey: ['customer'] }),
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: ['customer-summary'] }),
      ]);
      setShowCancelModal(false);
      setMsg(t('sales.cancelled', { defaultValue: 'Sale cancelled successfully.' }));
    } catch (error: any) {
      setShowCancelModal(false);
      setMsg(error?.userMessage ?? error?.message ?? t('sales.cancelFailed', { defaultValue: 'Sale could not be cancelled. If there are active payments or advance settlements on this sale, reverse them first.' }));
    } finally {
      setCancelBusy(false);
    }
  };

  const confirmCancel = () => {
    if (!sale) return;
    setShowCancelModal(true);
  };

  const isCancelled = sale?.salesStatus === 'CANCELLED';
  const statusLabel = isCancelled ? 'CANCELLED' : sale?.paymentStatus?.toUpperCase() || 'DUE';
  const statusKind: 'success' | 'warning' | 'info' | 'danger' | 'neutral' =
    isCancelled
      ? 'danger'
      : statusLabel === 'PAID'
        ? 'success'
        : statusLabel === 'PARTIAL'
          ? 'info'
          : statusLabel === 'DUE'
            ? 'warning'
            : 'neutral';
  const gstDocumentLabel = documentLabel(tax?.documentType);

  return (
    <>
    <Screen scroll={false} style={styles.safe} contentStyle={styles.content}>
      <BrickScreenHeader
        title={sale?.invoiceNumber ? `Invoice #${sale.invoiceNumber}` : 'Sale details'}
        subtitle={(sale?.customer?.name || sale?.customerName) ? `Customer: ${sale.customer?.name || sale.customerName}` : 'Invoice breakdown & transaction details'}
        showBack
        delay={0}
      />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        {q.isLoading ? <><SkeletonBox height={140} borderRadius={16} /><SkeletonBox height={120} borderRadius={16} /></> : null}
        {q.isError ? <View style={styles.error}><Text style={styles.errorText}>{(q.error as any)?.userMessage ?? (q.error as any)?.message ?? 'Unable to load this sale.'}</Text></View> : null}
        {sale ? <>
          {isCancelled ? <View style={styles.voidBanner}><Text style={styles.voidBannerTitle}>CANCELLED / VOID</Text><Text style={styles.voidBannerText}>This document is retained for history only. Its original values are not recalculated.</Text></View> : null}

          <MotionView delay={20} duration={240} translateY={6}>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.flex}>
                  <Text style={styles.eyebrow}>Customer</Text>
                  <Text style={styles.customer}>{sale.customer?.name || sale.customerName || sale.customerId}</Text>
                  {(sale.customer?.mobile || sale.customerMobile) ? <Text style={styles.muted}>+91 {sale.customer?.mobile || sale.customerMobile}</Text> : null}
                  {showRegisteredDocumentIdentity && tax?.buyerGstin ? <Text style={styles.taxMeta}>GSTIN: {tax.buyerGstin}</Text> : null}
                  {showRegisteredDocumentIdentity && tax?.buyerStateCode ? <Text style={styles.taxMeta}>Buyer State Code: {tax.buyerStateCode}</Text> : null}
                </View>
                <View style={styles.badges}>
                  <StatusBadge tone={statusKind} label={statusLabel} />
                  <Text style={styles.typeBadge}>{isMaterialSale ? 'MATERIAL SALE' : 'BRICK SALE'} · {sale.invoiceType}</Text>
                  {gstDocumentLabel ? <Text style={styles.taxBadge}>{gstDocumentLabel}</Text> : null}
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.rowBetween}>
                <Metric label="Total amount" value={money(sale.totalAmount, locale)} />
                <Metric
                  label="Due amount"
                  value={isCancelled ? `${money(0, locale)} (Cancelled)` : money(sale.dueAmount, locale)}
                  danger={!isCancelled && Number(sale.dueAmount) > 0}
                />
              </View>
              <Text style={styles.date}>Date: {formatDate(sale.salesDate, locale)}</Text>
              {tax ? (
                <Text style={styles.snapshotNote}>
                  {showTaxBreakdown
                    ? `GST V2 · ${tax.pricingTaxMode === 'INCLUSIVE_OF_TAX' ? 'Entered price included GST' : 'GST was added to entered price'} · Tax values preserved from the posted invoice snapshot.`
                    : tax.documentType === 'BILL_OF_SUPPLY'
                      ? 'GST V2 Bill of Supply · HSN/document identity preserved from the posted snapshot; no GST amount is charged.'
                      : 'Non-GST invoice · document identity and original values are preserved from the posted snapshot.'}
                </Text>
              ) : <Text style={styles.snapshotNote}>Legacy invoice · shown from historical sale values without recalculating tax from current GST settings.</Text>}
            </View>
          </MotionView>

          {showRegisteredDocumentIdentity && tax ? <MotionView delay={35} duration={250} translateY={7}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{showTaxBreakdown ? 'GST Details' : 'Bill of Supply Details'}</Text>
              <TaxRow label="Seller GSTIN" value={tax.sellerGstin || '-'} />
              <TaxRow label="Seller State" value={tax.sellerStateCode || '-'} />
              <TaxRow label="Buyer GSTIN" value={tax.buyerGstin || 'Unregistered customer'} />
              <TaxRow label="Buyer State" value={tax.buyerStateCode || '-'} />
              <TaxRow label="Place of Supply" value={tax.placeOfSupplyStateCode || '-'} />
              {showTaxBreakdown ? <>
                <View style={styles.divider} />
                <TaxRow label="Taxable Amount" value={money(tax.taxableValue, locale)} />
                <TaxRow label="CGST" value={money(tax.cgstAmount, locale)} />
                <TaxRow label="SGST" value={money(tax.sgstAmount, locale)} />
                <TaxRow label="IGST" value={money(tax.igstAmount, locale)} />
                <TaxRow label="Total GST" value={money(tax.totalTaxAmount, locale)} strong />
              </> : null}
            </View>
          </MotionView> : null}

          <MotionView delay={40} duration={260} translateY={8}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Items</Text>
              {(sale.items ?? []).map((item, index) => {
                const material = item.itemType === 'MATERIAL' || Boolean(item.materialId);
                const name = item.itemNameSnapshot || item.itemName || item.brickSize?.name || bricks.data.find((b) => b.id === item.brickSizeId)?.name || (material ? 'Purchased material' : 'Brick item');
                const unit = material ? (item.unitCodeSnapshot || item.unitCode || 'unit') : 'bricks';
                const snapshot = snapshotLines[index];
                return <View key={item.id ?? `item-${index}`} style={[styles.item, index > 0 && styles.itemBorder]}>
                  <View style={styles.flex}>
                    <Text style={styles.itemName}>{name}</Text>
                    <Text style={styles.muted}>{formatNumber(Number(item.quantity), locale)} {unit} × {money(item.rate, locale)}</Text>
                    {showHsn && snapshot ? <Text style={styles.taxMeta}>HSN {snapshot.hsnCode || '-'} · {snapshot.taxability || '-'}</Text> : null}
                    {showTaxBreakdown && snapshot ? <Text style={styles.taxMeta}>GST {Number(snapshot.gstRate ?? 0)}% · Taxable {money(snapshot.taxableValue, locale)} · CGST {money(snapshot.cgstAmount, locale)} · SGST {money(snapshot.sgstAmount, locale)} · IGST {money(snapshot.igstAmount, locale)}</Text> : null}
                    {material && item.costTrustedSnapshot && item.costAmountSnapshot != null ? <Text style={styles.cost}>COGS snapshot: {money(item.costAmountSnapshot, locale)}</Text> : null}
                  </View>
                  <Text style={styles.itemAmount}>{money(item.amount, locale)}</Text>
                </View>;
              })}
            </View>
          </MotionView>

          <MotionView delay={50} duration={270} translateY={9}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Settlement</Text>
              {sale.subtotalAmount != null ? <TaxRow label="Items Total" value={money(sale.subtotalAmount, locale)} /> : null}
              {sale.transportCharge != null ? <TaxRow label="Transportation" value={money(sale.transportCharge, locale)} /> : null}
              {showTaxBreakdown && sale.taxableAmount != null ? <TaxRow label="Taxable Amount" value={money(sale.taxableAmount, locale)} /> : null}
              {showTaxBreakdown && sale.gstAmount != null ? <TaxRow label="GST" value={money(sale.gstAmount, locale)} /> : null}
              <TaxRow label="Grand Total" value={money(sale.totalAmount, locale)} strong />
              <TaxRow label="Received" value={money(sale.paidAmount, locale)} />
              <TaxRow
                label="Outstanding"
                value={isCancelled ? `${money(0, locale)} (Cancelled)` : money(sale.dueAmount, locale)}
                strong
                danger={!isCancelled && Number(sale.dueAmount) > 0}
              />
            </View>
          </MotionView>

          {msg ? <View style={styles.message}><Text style={styles.messageText}>{msg}</Text></View> : null}
          <MotionView delay={60} duration={280} translateY={10}>
            <View style={styles.actions}>
              <PressableMotion scaleOnPress={0.98} style={styles.share} onPress={() => void prepareShare()} disabled={sharing}>
                <IconReceipt size={20} color="#FFFFFF" />
                <Text style={styles.shareText}>{sharing ? 'Preparing...' : 'Share Invoice'}</Text>
              </PressableMotion>
              {canManageSales && sale.salesStatus !== 'CANCELLED' ? <PressableMotion scaleOnPress={0.98} style={styles.cancel} onPress={confirmCancel}><Text style={styles.cancelText}>Cancel / reverse sale</Text></PressableMotion> : null}
            </View>
          </MotionView>
          {sale && canManageSales ? (
            <BrickConfirmModal
              visible={showCancelModal}
              onClose={() => setShowCancelModal(false)}
              onConfirm={handleConfirmCancel}
              loading={cancelBusy}
              variant="danger"
              title={t('sales.cancelSale', { defaultValue: 'Cancel / Reverse Sale' })}
              subtitle={sale.invoiceNumber ? `Invoice #${sale.invoiceNumber}` : 'Cancel Transaction'}
              message="Are you sure you want to cancel this sale? This will reverse the finished goods / material stock deduction and update the customer ledger balance."
              highlightAmount={money(sale.totalAmount, locale)}
              highlightLabel="Total Sale Amount"
              highlightBadge={sale.invoiceType}
              highlightRows={[
                { label: 'Customer', value: sale.customer?.name || sale.customerName || 'Customer' },
                {
                  label: 'Outstanding Due',
                  value: money(sale.dueAmount, locale),
                  color: Number(sale.dueAmount) > 0 ? '#DC2626' : undefined,
                },
              ]}
              noticeText="Tax invoice snapshots and audit logs are securely retained for tax and accounting compliance."
              noticeType="warning"
              confirmText="Yes, Cancel Sale"
              cancelText="Keep Sale"
            />
          ) : null}
        </> : null}
      </ScrollView>
    </Screen>

    <MobileShareComposer
      visible={shareOpen}
      title="Share invoice"
      initialMessage={shareMessage}
      busy={sharing}
      statusMessage={shareStatus}
      errorMessage={shareError}
      onClose={() => {
        setShareOpen(false);
        setShareStatus(null);
        setShareError(null);
      }}
      onSharePdf={sharePdf}
      onWhatsApp={shareWhatsApp}
    />
  </>
  );
}

function Metric({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={[styles.metricValue, danger && styles.danger]}>{value}</Text></View>;
}

function TaxRow({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return <View style={styles.taxRow}><Text style={[styles.taxRowLabel, strong && styles.strong]}>{label}</Text><Text style={[styles.taxRowValue, strong && styles.strong, danger && styles.danger]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8F9FA', flexGrow: 1 },
  scrollView: { flex: 1, backgroundColor: '#F8F9FA' },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 84, gap: 14 },
  card: { backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#ECEEF2', padding: 16, gap: 10 },
  voidBanner: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 14, padding: 13, gap: 3 },
  voidBannerTitle: { color: '#B91C1C', fontSize: 14, fontWeight: '900', letterSpacing: 0.4 },
  voidBannerText: { color: '#991B1B', fontSize: 12, lineHeight: 17 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1 },
  badges: { alignItems: 'flex-end', gap: 6 },
  eyebrow: { fontSize: 11, fontWeight: '600', color: '#64748B', textTransform: 'uppercase' },
  customer: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  muted: { fontSize: 12.5, color: '#64748B' },
  taxMeta: { fontSize: 11.5, color: '#475569', marginTop: 2, lineHeight: 16 },
  typeBadge: { fontSize: 10, fontWeight: '700', color: '#475569', backgroundColor: '#F1F5F9', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  taxBadge: { fontSize: 10, fontWeight: '900', color: '#C2410C', backgroundColor: '#FFF7ED', borderColor: '#FDBA74', borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  divider: { height: 1, backgroundColor: '#F1F5F9' },
  metric: { flex: 1 },
  metricLabel: { fontSize: 12, color: '#64748B' },
  metricValue: { fontSize: 19, fontWeight: '800', color: '#0F172A' },
  danger: { color: '#EA580C' },
  strong: { fontWeight: '900' },
  date: { fontSize: 12, color: '#64748B' },
  snapshotNote: { fontSize: 10.5, color: '#64748B', lineHeight: 15, paddingTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  item: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, paddingVertical: 5 },
  itemBorder: { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 11 },
  itemName: { fontSize: 14.5, fontWeight: '700', color: '#0F172A' },
  itemAmount: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cost: { fontSize: 11, color: '#475569', marginTop: 2 },
  taxRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 3 },
  taxRowLabel: { flex: 1, color: '#64748B', fontSize: 12 },
  taxRowValue: { color: '#0F172A', fontSize: 12.5, fontWeight: '700', textAlign: 'right' },
  actions: { gap: 10 },
  share: { backgroundColor: '#079447', height: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  shareText: { fontSize: 15, fontWeight: '700', color: '#FFF' },
  cancel: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#FECDD3', height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#E11D48' },
  message: { backgroundColor: '#EFF6FF', borderRadius: 10, padding: 11, borderWidth: 1, borderColor: '#BFDBFE' },
  messageText: { fontSize: 13, fontWeight: '600', color: '#1D4ED8', textAlign: 'center' },
  error: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', borderWidth: 1, borderRadius: 12, padding: 12 },
  errorText: { color: '#B91C1C' },
});