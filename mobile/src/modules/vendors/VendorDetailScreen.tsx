import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconHandRupeePayment,
  IconIndianRupee,
  IconOpenBook,
  IconShieldAlert,
  IconWallet,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import {
  formatCurrencyINR,
  formatDate,
  type SupportedLocale,
} from '@/core/i18n';
import { vendorsApi } from './api';

type HistoryTab = 'PAYMENTS' | 'SETTLEMENTS';

export function VendorDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const [activeHistoryTab, setActiveHistoryTab] = useState<HistoryTab>('PAYMENTS');

  const vendor = useQuery({
    queryKey: ['vendors', 'detail', id],
    queryFn: () => vendorsApi.get(id!),
    enabled: Boolean(id),
  });

  const summary = useQuery({
    queryKey: ['vendors', 'summary', id],
    queryFn: () => vendorsApi.summary(id!),
    enabled: Boolean(id),
  });

  const payments = useQuery({
    queryKey: ['vendors', 'payments', id],
    queryFn: () => vendorsApi.payments(id!),
    enabled: Boolean(id),
  });

  const settlements = useQuery({
    queryKey: ['vendors', 'settlements', id],
    queryFn: () => vendorsApi.settlements(id!),
    enabled: Boolean(id),
  });

  const v = vendor.data;
  const sm = summary.data;

  const due = Number(sm?.currentOutstanding ?? 0);
  const advance = Number(sm?.availableAdvance ?? 0);
  const totalPurchase = Number(sm?.totalPurchase ?? 0);
  const totalPaid = Number(sm?.totalPaid ?? 0);

  const paymentRows = payments.data ?? [];
  const settlementRows = settlements.data?.rows ?? [];

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={v?.name ?? t('vendors.vendor', { defaultValue: 'Vendor' })}
          subtitle={v?.district ? `Supplier Account · ${v.district}` : 'Supplier Account & Ledger'}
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
          {vendor.isLoading ? (
            <ShimmerProvider>
              <View style={s.skeletonStack}>
                <SkeletonBox width="100%" height={120} borderRadius={18} />
                <SkeletonBox width="100%" height={54} borderRadius={14} />
                <SkeletonBox width="100%" height={160} borderRadius={18} />
              </View>
            </ShimmerProvider>
          ) : vendor.isError || !v ? (
            <View style={s.errorCard}>
              <View style={s.errorIconCircle}>
                <IconShieldAlert size={28} color="#DC2626" />
              </View>
              <Text style={s.errorTitle}>Could not load vendor</Text>
              <Text style={s.errorDesc}>
                {t('vendors.loadFailed', { defaultValue: 'Vendor details could not be found.' })}
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                style={s.retryBtn}
                onPress={() => void vendor.refetch()}
              >
                <Text style={s.retryBtnText}>Retry</Text>
              </PressableMotion>
            </View>
          ) : (
            <>
              {/* 2. Vendor Profile Info Card */}
              <MotionView delay={30} duration={240} translateY={4}>
                <View style={s.profileCard}>
                  <View style={s.profileTopRow}>
                    <View style={s.avatarCircle}>
                      <Text style={s.avatarText}>
                        {v.name ? getInitials(v.name) : 'VN'}
                      </Text>
                    </View>
                    <View style={s.profileMetaCol}>
                      <Text style={s.profileName} numberOfLines={1}>
                        {v.name}
                      </Text>
                      <Text style={s.profileMobile}>
                        {v.mobile ? `📞 ${v.mobile}` : t('vendors.noMobile', { defaultValue: 'No mobile' })}
                      </Text>
                      {v.gstin ? (
                        <View style={s.gstinBadge}>
                          <Text style={s.gstinBadgeText}>GSTIN: {v.gstin}</Text>
                        </View>
                      ) : null}
                      {v.address ? (
                        <Text style={s.profileAddress} numberOfLines={2}>
                          📍 {v.address}
                          {v.district ? `, ${v.district}` : ''}
                          {v.state ? `, ${v.state}` : ''}
                        </Text>
                      ) : v.district ? (
                        <Text style={s.profileAddress} numberOfLines={1}>
                          📍 {v.district}{v.state ? `, ${v.state}` : ''}
                        </Text>
                      ) : null}
                    </View>
                    <View style={s.statusBadgeWrapper}>
                      <View
                        style={[
                          s.activeStatusPill,
                          v.status === 'INACTIVE' ? s.inactiveStatusPill : s.activeStatusPill,
                        ]}
                      >
                        <Text
                          style={[
                            s.activeStatusText,
                            v.status === 'INACTIVE' ? s.inactiveStatusText : s.activeStatusText,
                          ]}
                        >
                          {v.status || 'ACTIVE'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {v.notes ? (
                    <View style={s.profileNotesBox}>
                      <Text style={s.profileNotesLabel}>Notes:</Text>
                      <Text style={s.profileNotesText}>{v.notes}</Text>
                    </View>
                  ) : null}
                </View>
              </MotionView>

              {/* 3. Financial Balance KPI Cards */}
              <MotionView delay={50} duration={240} translateY={4}>
                <View style={s.balanceGrid}>
                  {/* Current Payable (We Owe) */}
                  <View style={[s.balanceCard, due > 0 ? s.balanceCardPayable : null]}>
                    <View style={s.balanceIconRow}>
                      <View style={[s.balanceIconBg, { backgroundColor: '#FEE2E2' }]}>
                        <IconIndianRupee size={15} color="#DC2626" />
                      </View>
                      <Text style={s.balanceLabel}>
                        {t('vendors.payable', { defaultValue: 'CURRENT PAYABLE' }).toUpperCase()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        s.balanceValue,
                        { color: due > 0 ? '#DC2626' : '#07152F' },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {formatCurrencyINR(due, locale)}
                    </Text>
                    <Text style={s.balanceSub}>
                      {due > 0 ? 'Pending payout to vendor' : 'No balance due'}
                    </Text>
                  </View>

                  {/* Available Advance Held */}
                  <View style={[s.balanceCard, advance > 0 ? s.balanceCardAdvance : null]}>
                    <View style={s.balanceIconRow}>
                      <View style={[s.balanceIconBg, { backgroundColor: '#E8F8F0' }]}>
                        <IconWallet size={15} color="#0D8A58" />
                      </View>
                      <Text style={s.balanceLabel}>
                        {t('vendors.advance', { defaultValue: 'AVAILABLE ADVANCE' }).toUpperCase()}
                      </Text>
                    </View>
                    <Text
                      style={[
                        s.balanceValue,
                        { color: advance > 0 ? '#0D8A58' : '#07152F' },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {formatCurrencyINR(advance, locale)}
                    </Text>
                    <Text style={s.balanceSub}>
                      {advance > 0 ? 'Deposit balance held' : 'No advance recorded'}
                    </Text>
                  </View>
                </View>

                {/* Additional Summary Stats Row */}
                {(totalPurchase > 0 || totalPaid > 0) && (
                  <View style={s.extraStatsRow}>
                    <View style={s.extraStatItem}>
                      <Text style={s.extraStatLabel}>Total Purchases</Text>
                      <Text style={s.extraStatValue}>
                        {formatCurrencyINR(totalPurchase, locale)}
                      </Text>
                    </View>
                    <View style={s.extraStatDivider} />
                    <View style={s.extraStatItem}>
                      <Text style={s.extraStatLabel}>Total Paid</Text>
                      <Text style={s.extraStatValue}>
                        {formatCurrencyINR(totalPaid, locale)}
                      </Text>
                    </View>
                  </View>
                )}
              </MotionView>

              {/* 4. Quick Action Buttons */}
              <MotionView delay={70} duration={240} translateY={4}>
                <View style={s.quickActionsSection}>
                  <PressableMotion
                    scaleOnPress={0.97}
                    style={s.payVendorActionBtn}
                    onPress={() =>
                      router.push({
                        pathname: '/vendors/[id]/payment',
                        params: { id: id! },
                      })
                    }
                  >
                    <IconHandRupeePayment size={18} color="#FFFFFF" />
                    <Text style={s.payVendorActionBtnText}>
                      {t('vendors.pay', { defaultValue: 'Pay Vendor' })}
                    </Text>
                  </PressableMotion>

                  <View style={s.secondaryActionsRow}>
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.secondaryActionBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/vendors/[id]/ledger',
                          params: { id: id! },
                        })
                      }
                    >
                      <IconOpenBook size={16} color="#1E293B" />
                      <Text style={s.secondaryActionBtnText}>
                        {t('vendors.ledger', { defaultValue: 'Vendor Ledger' })}
                      </Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.secondaryActionBtn}
                      onPress={() =>
                        router.push({
                          pathname: '/vendors/[id]/edit',
                          params: { id: id! },
                        })
                      }
                    >
                      <Text style={s.secondaryActionBtnText}>
                        {t('vendors.edit', { defaultValue: 'Edit Profile' })}
                      </Text>
                    </PressableMotion>
                  </View>
                </View>
              </MotionView>

              {/* 5. Transaction History Section with Tabs */}
              <MotionView delay={90} duration={240} translateY={4}>
                <View style={s.historySection}>
                  <View style={s.historyTabsHeader}>
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={[
                        s.historyTabBtn,
                        activeHistoryTab === 'PAYMENTS' && s.historyTabBtnActive,
                      ]}
                      onPress={() => setActiveHistoryTab('PAYMENTS')}
                    >
                      <Text
                        style={[
                          s.historyTabBtnText,
                          activeHistoryTab === 'PAYMENTS' && s.historyTabBtnTextActive,
                        ]}
                      >
                        {t('vendors.paymentHistory', { defaultValue: 'Payment History' })}
                        {paymentRows.length > 0 ? ` (${paymentRows.length})` : ''}
                      </Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.96}
                      style={[
                        s.historyTabBtn,
                        activeHistoryTab === 'SETTLEMENTS' && s.historyTabBtnActive,
                      ]}
                      onPress={() => setActiveHistoryTab('SETTLEMENTS')}
                    >
                      <Text
                        style={[
                          s.historyTabBtnText,
                          activeHistoryTab === 'SETTLEMENTS' && s.historyTabBtnTextActive,
                        ]}
                      >
                        {t('vendors.settlementHistory', { defaultValue: 'Settlements' })}
                        {settlementRows.length > 0 ? ` (${settlementRows.length})` : ''}
                      </Text>
                    </PressableMotion>
                  </View>

                  {/* Tab 1: Payment Receipts */}
                  {activeHistoryTab === 'PAYMENTS' && (
                    <View style={s.historyListWrapper}>
                      {payments.isLoading ? (
                        <ShimmerProvider>
                          <View style={{ gap: 8 }}>
                            <SkeletonBox width="100%" height={74} borderRadius={12} />
                            <SkeletonBox width="100%" height={74} borderRadius={12} />
                          </View>
                        </ShimmerProvider>
                      ) : paymentRows.length === 0 ? (
                        <View style={s.historyEmptyBox}>
                          <Text style={s.historyEmptyTitle}>No payments recorded</Text>
                          <Text style={s.historyEmptySub}>
                            Payments recorded for this vendor will appear here.
                          </Text>
                        </View>
                      ) : (
                        paymentRows.slice(0, 15).map((p) => (
                          <View key={p.id} style={s.historyItemCard}>
                            <View style={s.historyItemTopRow}>
                              <View>
                                <Text style={s.historyItemAmount}>
                                  {formatCurrencyINR(Number(p.amount), locale)}
                                </Text>
                                <View style={s.historyItemMethodRow}>
                                  <View style={s.methodPill}>
                                    <Text style={s.methodPillText}>
                                      {p.paymentMethod.replaceAll('_', ' ')}
                                    </Text>
                                  </View>
                                  <Text style={s.historyItemDate}>
                                    {formatDate(p.paymentDate || p.createdAt, locale)}
                                  </Text>
                                </View>
                              </View>

                              <View style={s.historyItemPurposeCol}>
                                <View
                                  style={[
                                    s.purposePill,
                                    p.purpose === 'ADVANCE'
                                      ? s.purposePillAdvance
                                      : s.purposePillPayable,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      s.purposePillText,
                                      p.purpose === 'ADVANCE'
                                        ? s.purposeTextAdvance
                                        : s.purposeTextPayable,
                                    ]}
                                  >
                                    {p.purpose === 'ADVANCE' ? 'ADVANCE' : 'AGAINST PAYABLE'}
                                  </Text>
                                </View>
                              </View>
                            </View>

                            {p.notes ? (
                              <Text style={s.historyItemNotes}>Note: {p.notes}</Text>
                            ) : null}

                            {/* Reversal action if eligible */}
                            <View style={s.historyItemFooter}>
                              {p.cashierId ? (
                                <Text style={s.historyCashierText}>Handled by Cashier</Text>
                              ) : <View />}
                              <PressableMotion
                                scaleOnPress={0.96}
                                style={s.reversalBtn}
                                onPress={() =>
                                  router.push({
                                    pathname: '/vendors/[id]/reverse',
                                    params: {
                                      id: id!,
                                      kind: 'payment',
                                      targetId: p.id,
                                    },
                                  })
                                }
                              >
                                <Text style={s.reversalBtnText}>
                                  {t('vendors.reverse', { defaultValue: 'Reverse Payment' })}
                                </Text>
                              </PressableMotion>
                            </View>
                          </View>
                        ))
                      )}
                    </View>
                  )}

                  {/* Tab 2: Advance Settlements */}
                  {activeHistoryTab === 'SETTLEMENTS' && (
                    <View style={s.historyListWrapper}>
                      {settlements.isLoading ? (
                        <ShimmerProvider>
                          <View style={{ gap: 8 }}>
                            <SkeletonBox width="100%" height={74} borderRadius={12} />
                            <SkeletonBox width="100%" height={74} borderRadius={12} />
                          </View>
                        </ShimmerProvider>
                      ) : settlementRows.length === 0 ? (
                        <View style={s.historyEmptyBox}>
                          <Text style={s.historyEmptyTitle}>No advance settlements</Text>
                          <Text style={s.historyEmptySub}>
                            Advance deductions applied against material purchases appear here.
                          </Text>
                        </View>
                      ) : (
                        settlementRows.slice(0, 15).map((x) => {
                          const invoiceNo = x.purchase?.invoiceNumber || x.materialPurchase?.invoiceNumber;
                          const sDate = x.transactionDate || x.settlementDate || x.createdAt;
                          const sAmount = Number(x.amount ?? x.settledAmount ?? 0);

                          return (
                            <View key={x.id} style={s.historyItemCard}>
                              <View style={s.historyItemTopRow}>
                                <View>
                                  <Text style={s.historyItemAmount}>
                                    {formatCurrencyINR(sAmount, locale)}
                                  </Text>
                                  <Text style={s.historyItemDate}>
                                    {invoiceNo
                                      ? `Invoice #${invoiceNo}`
                                      : t('vendors.advanceApplied', { defaultValue: 'Advance Applied' })}{' '}
                                    · {formatDate(sDate, locale)}
                                  </Text>
                                </View>

                                <View
                                  style={[
                                    s.statusPillSmall,
                                    x.status === 'REVERSED'
                                      ? s.statusPillReversed
                                      : s.statusPillActive,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      s.statusPillSmallText,
                                      x.status === 'REVERSED'
                                        ? s.statusTextReversed
                                        : s.statusTextActive,
                                    ]}
                                  >
                                    {x.status}
                                  </Text>
                                </View>
                              </View>

                              {/* Reversal action if active */}
                              {x.status === 'ACTIVE' && (
                                <View style={s.historyItemFooter}>
                                  <PressableMotion
                                    scaleOnPress={0.96}
                                    style={s.reversalBtn}
                                    onPress={() =>
                                      router.push({
                                        pathname: '/vendors/[id]/reverse',
                                        params: {
                                          id: id!,
                                          kind: 'settlement',
                                          targetId: x.id,
                                        },
                                      })
                                    }
                                  >
                                    <Text style={s.reversalBtnText}>
                                      {t('vendors.reverse', { defaultValue: 'Reverse Settlement' })}
                                    </Text>
                                  </PressableMotion>
                                </View>
                              )}
                            </View>
                          );
                        })
                      )}
                    </View>
                  )}
                </View>
              </MotionView>
            </>
          )}

          <View style={s.bottomSpacer} />
        </ScrollView>
      </Screen>
    </View>
  );
}

// Helpers
function getInitials(name: string): string {
  if (!name) return 'VN';
  const clean = name.trim();
  if (clean.length === 0) return 'VN';
  const parts = clean.split(/\s+/).filter(Boolean);
  const first = parts[0] ?? 'V';
  const second = parts[1];
  if (second) {
    return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
  }
  return first.slice(0, 2).toUpperCase();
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
  skeletonStack: {
    gap: 12,
    marginTop: 8,
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginTop: 16,
  },
  errorIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 6,
  },
  errorDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#1E6E4E',
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0369A1',
  },
  profileMetaCol: {
    flex: 1,
    paddingRight: 6,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  profileMobile: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '600',
    marginBottom: 4,
  },
  gstinBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  gstinBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  profileAddress: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 2,
  },
  statusBadgeWrapper: {
    alignItems: 'flex-end',
  },
  activeStatusPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
  },
  inactiveStatusPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  inactiveStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  profileNotesBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  profileNotesLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 2,
  },
  profileNotesText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
  },
  balanceGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  balanceCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  balanceCardPayable: {
    borderColor: '#FECACA',
    backgroundColor: '#FFFBFA',
  },
  balanceCardAdvance: {
    borderColor: '#A7F3D0',
    backgroundColor: '#FAFCF9',
  },
  balanceIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  balanceIconBg: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.4,
    flex: 1,
  },
  balanceValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#07152F',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  balanceSub: {
    fontSize: 10.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
  extraStatsRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  extraStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  extraStatLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 2,
  },
  extraStatValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  extraStatDivider: {
    width: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  quickActionsSection: {
    marginBottom: 16,
    gap: 8,
  },
  payVendorActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E6E4E',
    height: 48,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#1E6E4E',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  payVendorActionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 6,
  },
  secondaryActionBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  historySection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  historyTabsHeader: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
    gap: 4,
  },
  historyTabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  historyTabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  historyTabBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  historyTabBtnTextActive: {
    fontWeight: '700',
    color: '#1E6E4E',
  },
  historyListWrapper: {
    gap: 8,
  },
  historyEmptyBox: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  historyEmptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  historyEmptySub: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
  },
  historyItemCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  historyItemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  historyItemAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.1,
    marginBottom: 3,
  },
  historyItemMethodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  methodPill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  methodPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  historyItemDate: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  historyItemPurposeCol: {
    alignItems: 'flex-end',
  },
  purposePill: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  purposePillPayable: {
    backgroundColor: '#EFF6FF',
  },
  purposeTextPayable: {
    color: '#2563EB',
  },
  purposePillAdvance: {
    backgroundColor: '#ECFDF5',
  },
  purposeTextAdvance: {
    color: '#047857',
  },
  purposePillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  historyItemNotes: {
    fontSize: 11.5,
    color: '#475569',
    marginTop: 6,
    fontStyle: 'italic',
  },
  historyItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  historyCashierText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  reversalBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  reversalBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },
  statusPillSmall: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  statusPillActive: {
    backgroundColor: '#ECFDF5',
  },
  statusTextActive: {
    color: '#047857',
  },
  statusPillReversed: {
    backgroundColor: '#FEE2E2',
  },
  statusTextReversed: {
    color: '#DC2626',
  },
  statusPillSmallText: {
    fontSize: 10,
    fontWeight: '800',
  },
  bottomSpacer: {
    height: 32,
  },
});
