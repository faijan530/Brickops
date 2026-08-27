import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView } from '@/design-system/motion';
import {
  IconIndianRupee,
  IconOpenBook,
  IconWallet,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { vendorsApi } from './api';

export function VendorLedgerScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const vendor = useQuery({
    queryKey: ['vendors', 'detail', id],
    queryFn: () => vendorsApi.get(id!),
    enabled: Boolean(id),
  });

  const sm = useQuery({
    queryKey: ['vendors', 'summary', id],
    queryFn: () => vendorsApi.summary(id!),
    enabled: Boolean(id),
  });

  const q = useQuery({
    queryKey: ['vendors', 'ledger', id],
    queryFn: () => vendorsApi.ledger(id!),
    enabled: Boolean(id),
  });

  const due = Number(sm.data?.currentOutstanding ?? 0);
  const advance = Number(sm.data?.availableAdvance ?? 0);
  const rows = q.data?.rows ?? [];

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('vendors.ledger', { defaultValue: 'Vendor Ledger' })}
          subtitle={vendor.data?.name ? `${vendor.data.name} · Running Statement` : 'Detailed transaction ledger & running balance'}
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Summary Balance Banner */}
          <MotionView delay={30} duration={240} translateY={4}>
            <View style={s.summaryCard}>
              <Text style={s.summaryTitle}>Account Balance Position</Text>
              <View style={s.summaryGrid}>
                <View style={s.summaryItem}>
                  <View style={s.summaryIconRow}>
                    <IconIndianRupee size={14} color="#DC2626" />
                    <Text style={s.summaryLabel}>
                      {t('vendors.payable', { defaultValue: 'Current Payable' }).toUpperCase()}
                    </Text>
                  </View>
                  <Text
                    style={[
                      s.summaryValue,
                      { color: due > 0 ? '#DC2626' : '#0F172A' },
                    ]}
                  >
                    {formatCurrencyINR(due, locale)}
                  </Text>
                </View>

                <View style={s.summaryDivider} />

                <View style={s.summaryItem}>
                  <View style={s.summaryIconRow}>
                    <IconWallet size={14} color="#0D8A58" />
                    <Text style={s.summaryLabel}>
                      {t('vendors.advance', { defaultValue: 'Advance Balance' }).toUpperCase()}
                    </Text>
                  </View>
                  <Text
                    style={[
                      s.summaryValue,
                      { color: advance > 0 ? '#0D8A58' : '#0F172A' },
                    ]}
                  >
                    {formatCurrencyINR(advance, locale)}
                  </Text>
                </View>
              </View>
            </View>
          </MotionView>

          {/* Ledger Section Header */}
          <View style={s.sectionHeaderRow}>
            <Text style={s.sectionHeaderTitle}>Transaction History</Text>
            {rows.length > 0 && (
              <View style={s.recordsCountPill}>
                <Text style={s.recordsCountText}>
                  {rows.length} {rows.length === 1 ? 'entry' : 'entries'}
                </Text>
              </View>
            )}
          </View>

          {/* Ledger Entries List */}
          {q.isLoading ? (
            <ShimmerProvider>
              <View style={s.skeletonStack}>
                <SkeletonBox width="100%" height={96} borderRadius={14} />
                <SkeletonBox width="100%" height={96} borderRadius={14} />
                <SkeletonBox width="100%" height={96} borderRadius={14} />
              </View>
            </ShimmerProvider>
          ) : rows.length === 0 ? (
            <View style={s.emptyBox}>
              <View style={s.emptyIconCircle}>
                <IconOpenBook size={32} color="#94A3B8" />
              </View>
              <Text style={s.emptyTitle}>No ledger transactions yet</Text>
              <Text style={s.emptySub}>
                Purchases, payments, and advance adjustments will automatically build the vendor ledger.
              </Text>
            </View>
          ) : (
            <View style={s.ledgerList}>
              {rows.map((r, idx) => {
                const debit = Number(r.debit || 0);
                const credit = Number(r.credit || 0);
                const balance = Number(r.balanceAfter || 0);
                const entryBadge = getEntryBadgeConfig(r.entryType);

                return (
                  <MotionView
                    key={r.id || idx}
                    delay={Math.min(idx * 20, 160)}
                    duration={220}
                    translateY={4}
                  >
                    <View style={s.ledgerCard}>
                      {/* Top Row: Type & Running Balance */}
                      <View style={s.ledgerTopRow}>
                        <View style={[s.entryTypeBadge, { backgroundColor: entryBadge.bg }]}>
                          <Text style={[s.entryTypeText, { color: entryBadge.color }]}>
                            {entryBadge.label}
                          </Text>
                        </View>
                        <View style={s.balanceAfterCol}>
                          <Text style={s.balanceAfterLabel}>Balance</Text>
                          <Text style={s.balanceAfterValue}>
                            {formatCurrencyINR(balance, locale)}
                          </Text>
                        </View>
                      </View>

                      {/* Middle Row: Debit / Credit Amounts */}
                      <View style={s.amountsRow}>
                        {debit > 0 && (
                          <View style={s.debitPill}>
                            <Text style={s.debitText}>
                              + {formatCurrencyINR(debit, locale)} (Debit)
                            </Text>
                          </View>
                        )}
                        {credit > 0 && (
                          <View style={s.creditPill}>
                            <Text style={s.creditText}>
                              - {formatCurrencyINR(credit, locale)} (Credit)
                            </Text>
                          </View>
                        )}
                        <Text style={s.entryDateText}>
                          {formatDate(r.createdAt, locale)}
                        </Text>
                      </View>

                      {/* Purchase Material Meta if available */}
                      {r.purchaseMeta?.materialName ? (
                        <View style={s.metaBox}>
                          <Text style={s.metaBoxTitle}>
                            📦 {r.purchaseMeta.materialName}
                            {r.purchaseMeta.invoiceNumber
                              ? ` · Invoice #${r.purchaseMeta.invoiceNumber}`
                              : ''}
                          </Text>
                          {(r.purchaseMeta.quantity || r.purchaseMeta.rate) ? (
                            <Text style={s.metaBoxSub}>
                              Qty: {r.purchaseMeta.quantity ?? '-'} | Rate: ₹{r.purchaseMeta.rate ?? '-'}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}

                      {/* Notes / Remarks */}
                      {r.notes ? (
                        <Text style={s.notesText}>Note: {r.notes}</Text>
                      ) : null}
                    </View>
                  </MotionView>
                );
              })}
            </View>
          )}

          <View style={s.bottomSpacer} />
        </ScrollView>
      </Screen>
    </View>
  );
}

// Helpers for ledger entry classification
function getEntryBadgeConfig(type: string) {
  switch (type) {
    case 'OPENING_BALANCE':
      return { label: 'OPENING BALANCE', bg: '#EFF6FF', color: '#1D4ED8' };
    case 'MATERIAL_PURCHASE':
      return { label: 'MATERIAL PURCHASE', bg: '#FEE2E2', color: '#B91C1C' };
    case 'VENDOR_PAYMENT':
      return { label: 'VENDOR PAYMENT', bg: '#ECFDF5', color: '#047857' };
    case 'ADVANCE_SETTLEMENT':
      return { label: 'ADVANCE SETTLEMENT', bg: '#FEF3C7', color: '#B45309' };
    case 'PAYMENT_REVERSAL':
      return { label: 'PAYMENT REVERSAL', bg: '#F3E8FF', color: '#7E22CE' };
    default:
      return { label: type.replaceAll('_', ' '), bg: '#F1F5F9', color: '#475569' };
  }
}

const s = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  summaryTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.2,
    marginBottom: 10,
  },
  summaryGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryItem: {
    flex: 1,
  },
  summaryIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.3,
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingTop: 8,
    paddingBottom: 8,
  },
  sectionHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: -0.1,
  },
  recordsCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
  },
  recordsCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  skeletonStack: {
    gap: 10,
    marginTop: 4,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 17,
  },
  ledgerList: {
    gap: 10,
    marginTop: 4,
  },
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  ledgerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  entryTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  entryTypeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  balanceAfterCol: {
    alignItems: 'flex-end',
  },
  balanceAfterLabel: {
    fontSize: 9.5,
    color: '#94A3B8',
    fontWeight: '600',
  },
  balanceAfterValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  amountsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  debitPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  debitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  creditPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  creditText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  entryDateText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  metaBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  metaBoxTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  metaBoxSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  notesText: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 6,
    fontStyle: 'italic',
  },
  bottomSpacer: {
    height: 32,
  },
});
