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
import {
  BookOpen,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  RotateCcw,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconHandRupeePayment,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import {
  formatCurrencyINR,
  formatDate,
  type SupportedLocale,
} from '@/core/i18n';
import { customersApi } from './api';

type HistoryTab = 'PAYMENTS' | 'SETTLEMENTS';

export function CustomerDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;

  const [activeHistoryTab, setActiveHistoryTab] = useState<HistoryTab>('PAYMENTS');

  const customer = useQuery({
    queryKey: ['customers', 'detail', id],
    queryFn: () => customersApi.get(id!),
    enabled: Boolean(id),
  });

  const summary = useQuery({
    queryKey: ['customers', 'summary', id],
    queryFn: () => customersApi.summary(id!),
    enabled: Boolean(id),
  });

  const payments = useQuery({
    queryKey: ['customers', 'payments', id],
    queryFn: () => customersApi.payments(id!),
    enabled: Boolean(id),
  });

  const settlements = useQuery({
    queryKey: ['customers', 'settlements', id],
    queryFn: () => customersApi.settlements(id!),
    enabled: Boolean(id),
  });

  const c = customer.data;
  const sm = summary.data;

  const due = Number(sm?.currentOutstanding ?? 0);
  const advance = Number(sm?.availableAdvance ?? 0);

  const paymentRows = payments.data?.rows ?? [];
  const settlementRows = settlements.data?.rows ?? [];

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={c?.name ?? t('customers.customer', { defaultValue: 'Customer' })}
          subtitle={c?.district ? `Customer Account · ${c.district}` : 'Customer Account & Ledger'}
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
          {customer.isLoading ? (
            <ShimmerProvider>
              <View style={s.skeletonStack}>
                <SkeletonBox width="100%" height={120} borderRadius={18} />
                <SkeletonBox width="100%" height={54} borderRadius={14} />
                <SkeletonBox width="100%" height={160} borderRadius={18} />
              </View>
            </ShimmerProvider>
          ) : customer.isError || !c ? (
            <View style={s.errorCard}>
              <View style={s.errorIconCircle}>
                <IconShieldAlert size={28} color="#DC2626" />
              </View>
              <Text style={s.errorTitle}>Could not load customer</Text>
              <Text style={s.errorDesc}>
                {t('customers.loadFailed', { defaultValue: 'Customer details could not be found.' })}
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                style={s.retryBtn}
                onPress={() => void customer.refetch()}
              >
                <Text style={s.retryBtnText}>Retry</Text>
              </PressableMotion>
            </View>
          ) : (
            <>
              {/* 2. Customer Profile Info Card */}
              <MotionView delay={30} duration={240} translateY={4}>
                <View style={s.profileCard}>
                  <View style={s.profileTopRow}>
                    <View style={s.avatarCircle}>
                      <Text style={s.avatarText}>
                        {c.name ? c.name.slice(0, 2).toUpperCase() : 'CU'}
                      </Text>
                    </View>
                    <View style={s.profileMetaCol}>
                      <Text style={s.profileName} numberOfLines={1}>
                        {c.name}
                      </Text>
                      {c.mobile ? (
                        <View style={s.metaInfoRow}>
                          <Phone size={12} color="#64748B" strokeWidth={2.2} />
                          <Text style={s.profileMobile}>{c.mobile}</Text>
                        </View>
                      ) : null}
                      {c.address || c.district ? (
                        <View style={s.metaInfoRow}>
                          <MapPin size={12} color="#64748B" strokeWidth={2.2} />
                          <Text style={s.profileAddress} numberOfLines={2}>
                            {[c.address, c.district].filter(Boolean).join(', ')}
                          </Text>
                        </View>
                      ) : null}
                      {c.gstin ? (
                        <View style={s.gstinBadge}>
                          <Text style={s.gstinBadgeText}>GSTIN: {c.gstin}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {/* 2-Column Balance Snapshot */}
                  <View style={s.balancesRow}>
                    <View style={s.balanceCol}>
                      <Text style={s.balanceLabel}>
                        {t('customers.outstanding', { defaultValue: 'CURRENT OUTSTANDING' })}
                      </Text>
                      <Text
                        style={[
                          s.balanceValue,
                          due > 0 ? { color: '#DC2626' } : { color: '#07152F' },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {formatCurrencyINR(due, locale)}
                      </Text>
                    </View>

                    <View style={s.balanceDivider} />

                    <View style={s.balanceCol}>
                      <Text style={s.balanceLabel}>
                        {t('customers.advance', { defaultValue: 'AVAILABLE ADVANCE' })}
                      </Text>
                      <Text
                        style={[
                          s.balanceValue,
                          advance > 0 ? { color: '#0D8A58' } : { color: '#64748B' },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {formatCurrencyINR(advance, locale)}
                      </Text>
                    </View>
                  </View>
                </View>
              </MotionView>

              {/* 3. Action Buttons Bar */}
              <MotionView delay={50} duration={240} translateY={4}>
                <View style={s.actionsBar}>
                  <PressableMotion
                    scaleOnPress={0.96}
                    style={s.primaryActionBtn}
                    onPress={() =>
                      router.push({
                        pathname: '/customers/[id]/payment',
                        params: { id: id! },
                      })
                    }
                  >
                    <IconHandRupeePayment size={16} color="#FFFFFF" />
                    <Text style={s.primaryActionBtnText}>
                      {t('customers.receive', { defaultValue: 'Receive money' })}
                    </Text>
                  </PressableMotion>

                  <PressableMotion
                    scaleOnPress={0.96}
                    style={s.secondaryActionBtn}
                    onPress={() =>
                      router.push({
                        pathname: '/customers/[id]/statement',
                        params: { id: id! },
                      })
                    }
                  >
                    <BookOpen size={15} color="#0D8A58" strokeWidth={2.2} />
                    <Text style={s.secondaryActionBtnText}>
                      {t('customers.statement', { defaultValue: 'Statement' })}
                    </Text>
                  </PressableMotion>

                  <PressableMotion
                    scaleOnPress={0.96}
                    style={s.secondaryActionBtn}
                    onPress={() =>
                      router.push({
                        pathname: '/customers/[id]/edit',
                        params: { id: id! },
                      })
                    }
                  >
                    <Pencil size={14} color="#475569" strokeWidth={2.2} />
                    <Text style={[s.secondaryActionBtnText, { color: '#475569' }]}>
                      {t('customers.edit', { defaultValue: 'Edit customer' })}
                    </Text>
                  </PressableMotion>
                </View>
              </MotionView>

              {/* 4. History Tabs */}
              <MotionView delay={70} duration={240} translateY={4}>
                <View style={s.historySection}>
                  <View style={s.historyTabsRow}>
                    <PressableMotion
                      scaleOnPress={0.97}
                      style={[
                        s.historyTab,
                        activeHistoryTab === 'PAYMENTS' && s.historyTabSelected,
                      ]}
                      onPress={() => setActiveHistoryTab('PAYMENTS')}
                    >
                      <Text
                        style={[
                          s.historyTabText,
                          activeHistoryTab === 'PAYMENTS' && s.historyTabTextSelected,
                        ]}
                      >
                        {t('customers.paymentHistory', { defaultValue: 'Payment history' })} ({paymentRows.length})
                      </Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.97}
                      style={[
                        s.historyTab,
                        activeHistoryTab === 'SETTLEMENTS' && s.historyTabSelected,
                      ]}
                      onPress={() => setActiveHistoryTab('SETTLEMENTS')}
                    >
                      <Text
                        style={[
                          s.historyTabText,
                          activeHistoryTab === 'SETTLEMENTS' && s.historyTabTextSelected,
                        ]}
                      >
                        {t('customers.settlementHistory', { defaultValue: 'Advance settlement history' })} ({settlementRows.length})
                      </Text>
                    </PressableMotion>
                  </View>

                  {/* Tab Contents */}
                  {activeHistoryTab === 'PAYMENTS' ? (
                    paymentRows.length === 0 ? (
                      <View style={s.emptyHistoryCard}>
                        <Text style={s.emptyHistoryText}>No payments recorded yet</Text>
                      </View>
                    ) : (
                      <View style={s.historyList}>
                        {paymentRows.map((p) => {
                          const isReversed = p.status === 'REVERSED';
                          return (
                            <View key={p.id} style={s.historyCard}>
                              <View style={s.historyCardTop}>
                                <View style={{ flex: 1 }}>
                                  <Text style={s.historyAmount}>
                                    {formatCurrencyINR(Number(p.amount), locale)}
                                  </Text>
                                  <Text style={s.historyMeta}>
                                    {p.paymentMethod} · {formatDate(p.paymentDate, locale)}
                                  </Text>
                                  {p.notes ? (
                                    <View style={s.notesRow}>
                                      <MessageSquare size={12} color="#94A3B8" strokeWidth={2} />
                                      <Text style={s.historyNotes} numberOfLines={2}>
                                        {p.notes}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>
                                <View
                                  style={[
                                    s.statusPill,
                                    isReversed
                                      ? { backgroundColor: '#FEE2E2' }
                                      : { backgroundColor: '#DCFCE7' },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      s.statusPillText,
                                      isReversed ? { color: '#DC2626' } : { color: '#15803D' },
                                    ]}
                                  >
                                    {p.status}
                                  </Text>
                                </View>
                              </View>

                              {p.status === 'ACTIVE' && (
                                <PressableMotion
                                  scaleOnPress={0.96}
                                  style={s.reverseBtn}
                                  onPress={() =>
                                    router.push({
                                      pathname: '/customers/[id]/reverse',
                                      params: {
                                        id: id!,
                                        kind: 'payment',
                                        targetId: p.id,
                                      },
                                    })
                                  }
                                >
                                  <RotateCcw size={12} color="#DC2626" strokeWidth={2.2} />
                                  <Text style={s.reverseBtnText}>
                                    {t('customers.reverse', { defaultValue: 'Reverse' })}
                                  </Text>
                                </PressableMotion>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )
                  ) : (
                    settlementRows.length === 0 ? (
                      <View style={s.emptyHistoryCard}>
                        <Text style={s.emptyHistoryText}>No advance settlements applied</Text>
                      </View>
                    ) : (
                      <View style={s.historyList}>
                        {settlementRows.map((x) => {
                          const isReversed = x.status === 'REVERSED';
                          const invoiceNo = x.sale?.invoiceNumber;
                          const sDate = x.transactionDate || x.settlementDate || x.createdAt;
                          const sAmount = Number(x.amount ?? x.settledAmount ?? 0);
                          return (
                            <View key={x.id} style={s.historyCard}>
                              <View style={s.historyCardTop}>
                                <View style={{ flex: 1 }}>
                                  <Text style={s.historyAmount}>
                                    {formatCurrencyINR(sAmount, locale)}
                                  </Text>
                                  <Text style={s.historyMeta}>
                                    {invoiceNo ?? t('customers.advanceApplied', { defaultValue: 'Advance Applied' })}{' '}
                                    · {formatDate(sDate, locale)}
                                  </Text>
                                </View>
                                <View
                                  style={[
                                    s.statusPill,
                                    isReversed
                                      ? { backgroundColor: '#FEE2E2' }
                                      : { backgroundColor: '#DCFCE7' },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      s.statusPillText,
                                      isReversed ? { color: '#DC2626' } : { color: '#15803D' },
                                    ]}
                                  >
                                    {x.status}
                                  </Text>
                                </View>
                              </View>

                              {x.status === 'ACTIVE' && (
                                <PressableMotion
                                  scaleOnPress={0.96}
                                  style={s.reverseBtn}
                                  onPress={() =>
                                    router.push({
                                      pathname: '/customers/[id]/reverse',
                                      params: {
                                        id: id!,
                                        kind: 'settlement',
                                        targetId: x.id,
                                      },
                                    })
                                  }
                                >
                                  <RotateCcw size={12} color="#DC2626" strokeWidth={2.2} />
                                  <Text style={s.reverseBtnText}>
                                    {t('customers.reverse', { defaultValue: 'Reverse' })}
                                  </Text>
                                </PressableMotion>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )
                  )}
                </View>
              </MotionView>
            </>
          )}
        </ScrollView>
      </Screen>
    </View>
  );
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
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 40,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    gap: 14,
  },

  /* Skeleton Stack */
  skeletonStack: {
    gap: 12,
  },

  /* Profile Card */
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.035,
    shadowRadius: 12,
    elevation: 2,
    gap: 14,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0D8A58',
  },
  profileMetaCol: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    color: '#07152F',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  metaInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  profileMobile: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '600',
  },
  gstinBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
    marginTop: 4,
  },
  gstinBadgeText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  profileAddress: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 16,
    flex: 1,
  },

  /* Balances Row */
  balancesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  balanceCol: {
    flex: 1,
  },
  balanceLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
    marginBottom: 3,
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  balanceDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 12,
  },

  /* Actions Bar */
  actionsBar: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryActionBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 12,
    paddingVertical: 11,
    gap: 6,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2.5,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 11,
    gap: 5,
  },
  secondaryActionBtnText: {
    color: '#0D8A58',
    fontSize: 12.5,
    fontWeight: '700',
  },

  /* History Section */
  historySection: {
    gap: 10,
  },
  historyTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#EEF2F6',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  historyTab: {
    flex: 1,
    paddingVertical: 8,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  historyTabSelected: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1.5,
  },
  historyTabText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  historyTabTextSelected: {
    color: '#07152F',
    fontWeight: '800',
  },
  historyList: {
    gap: 8,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 6,
    elevation: 1,
  },
  historyCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  historyAmount: {
    color: '#07152F',
    fontSize: 15.5,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  historyMeta: {
    color: '#64748B',
    fontSize: 11.5,
    marginTop: 2,
  },
  notesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  historyNotes: {
    color: '#64748B',
    fontSize: 11.5,
    flex: 1,
  },
  statusPill: {
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 5,
  },
  statusPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  reverseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  reverseBtnText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyHistoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyHistoryText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },

  /* Error State */
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    color: '#991B1B',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  errorDesc: {
    color: '#B91C1C',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
