import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  HardHat,
  IndianRupee,
  Layers,
  PeopleHeaderIllustration,
  Phone,
  RotateCcw,
  ShieldAlert,
  Tag,
  User,
  Wallet,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { labourApi } from './api';
import { labourBalance } from './model';

type DetailTab = 'WORK' | 'PAYMENTS' | 'LEDGER';

function capitalizeName(name?: string | null): string {
  if (!name) return 'Worker';
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function LabourDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<DetailTab>('WORK');
  const [refreshing, setRefreshing] = useState(false);

  const labourQuery = useQuery({
    queryKey: ['labour', 'detail', id],
    queryFn: () => labourApi.get(id!),
    enabled: Boolean(id),
  });

  const workQuery = useQuery({
    queryKey: ['labour', 'work', id],
    queryFn: () => labourApi.workList(undefined, id),
    enabled: Boolean(id),
  });

  const paymentsQuery = useQuery({
    queryKey: ['labour', 'payments', id],
    queryFn: () => labourApi.payments(undefined, id),
    enabled: Boolean(id),
  });

  const ledgerQuery = useQuery({
    queryKey: ['labour', 'ledger', id],
    queryFn: () => labourApi.ledger(id!),
    enabled: Boolean(id),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour', 'detail', id] }),
        qc.invalidateQueries({ queryKey: ['labour', 'work', id] }),
        qc.invalidateQueries({ queryKey: ['labour', 'payments', id] }),
        qc.invalidateQueries({ queryKey: ['labour', 'ledger', id] }),
      ]);
    } catch {
      // Graceful offline behavior
    } finally {
      setRefreshing(false);
    }
  }, [qc, id]);

  const labour = labourQuery.data;
  const rawOutstanding = Number(
    labour?.accountSummary?.currentOutstanding ?? labour?.openingBalance ?? 0
  );
  const balance = labourBalance(rawOutstanding);

  const workItems = workQuery.data?.items ?? [];
  const paymentItems = paymentsQuery.data?.items ?? [];
  const ledgerItems = ledgerQuery.data?.items ?? [];

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={capitalizeName(labour?.name) || t('labour.labourer', { defaultValue: 'Labour Profile' })}
          subtitle={
            labour?.mobile
              ? `${labour.mobile} • ${labour.defaultLabourCategory?.name ?? 'General'}`
              : (labour?.defaultLabourCategory?.name ?? 'Registered Labourer')
          }
          illustration={<PeopleHeaderIllustration width={105} height={85} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#0D8A58"
              colors={['#0D8A58']}
            />
          }
        >
          {/* 2. Hero Balance Card */}
          <MotionView delay={20} duration={240} translateY={4}>
            <View style={styles.heroCard}>
              <View style={styles.heroHeaderRow}>
                <View style={styles.heroBadgeRow}>
                  <Wallet
                    size={16}
                    color={
                      balance.kind === 'DUE'
                        ? '#DC2626'
                        : balance.kind === 'ADVANCE'
                        ? '#0D8A58'
                        : '#64748B'
                    }
                    strokeWidth={2.2}
                  />
                  <Text style={styles.heroLabel}>
                    {t(`labour.${balance.kind.toLowerCase()}`, { defaultValue: balance.kind })}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    labour?.status === 'ACTIVE'
                      ? styles.statusBadgeActive
                      : styles.statusBadgeInactive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      labour?.status === 'ACTIVE'
                        ? styles.statusBadgeTextActive
                        : styles.statusBadgeTextInactive,
                    ]}
                  >
                    {labour?.status ?? 'ACTIVE'}
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.heroAmount,
                  balance.kind === 'DUE'
                    ? styles.amountDue
                    : balance.kind === 'ADVANCE'
                    ? styles.amountAdvance
                    : styles.amountSettled,
                ]}
              >
                {formatCurrencyINR(balance.amount, locale)}
              </Text>

              {/* Sub metrics grid */}
              <View style={styles.metricsGrid}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Opening Balance</Text>
                  <Text style={styles.metricValue}>
                    {formatCurrencyINR(Number(labour?.openingBalance ?? 0), locale)}
                  </Text>
                </View>

                <View style={styles.metricDivider} />

                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Total Work</Text>
                  <Text style={styles.metricValue}>
                    {formatCurrencyINR(
                      Number(labour?.accountSummary?.totalWorkAmount ?? 0),
                      locale
                    )}
                  </Text>
                </View>

                <View style={styles.metricDivider} />

                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Total Paid</Text>
                  <Text style={styles.metricValue}>
                    {formatCurrencyINR(
                      Number(labour?.accountSummary?.totalPaidAmount ?? 0),
                      locale
                    )}
                  </Text>
                </View>
              </View>
            </View>
          </MotionView>

          {/* 3. Action Shortcuts (Record Work & Pay Labour) */}
          <MotionView delay={40} duration={240} translateY={4}>
            <View style={styles.actionsRow}>
              <PressableMotion
                scaleOnPress={0.95}
                onPress={() =>
                  router.push({
                    pathname: '/labour/work',
                    params: { labourId: id! },
                  })
                }
                style={styles.actionBtnSecondary}
              >
                <View style={styles.actionIconCircleMint}>
                  <HardHat size={20} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <View style={styles.actionTextCol}>
                  <Text style={styles.actionTitlePrimary}>
                    {t('labour.recordWork', { defaultValue: 'Record Work' })}
                  </Text>
                  <Text style={styles.actionSubtext}>Add day wages or custom work</Text>
                </View>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.95}
                onPress={() =>
                  router.push({
                    pathname: '/labour/payments',
                    params: { labourId: id! },
                  })
                }
                style={styles.actionBtnPrimary}
              >
                <View style={styles.actionIconCircleDark}>
                  <IndianRupee size={20} color="#FFFFFF" strokeWidth={2.2} />
                </View>
                <View style={styles.actionTextCol}>
                  <Text style={styles.actionTitleWhite}>
                    {t('labour.payments', { defaultValue: 'Pay Labour' })}
                  </Text>
                  <Text style={styles.actionSubtextWhite}>Record payout receipt</Text>
                </View>
              </PressableMotion>
            </View>
          </MotionView>

          {/* 4. Tab Navigation */}
          <MotionView delay={60} duration={240} translateY={4}>
            <View style={styles.tabContainer}>
              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => setActiveTab('WORK')}
                style={[styles.tabButton, activeTab === 'WORK' && styles.tabButtonActive]}
              >
                <Text
                  style={[styles.tabButtonText, activeTab === 'WORK' && styles.tabButtonTextActive]}
                >
                  {t('labour.recentWork', { defaultValue: 'Recent Work' })} ({workItems.length})
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => setActiveTab('PAYMENTS')}
                style={[styles.tabButton, activeTab === 'PAYMENTS' && styles.tabButtonActive]}
              >
                <Text
                  style={[
                    styles.tabButtonText,
                    activeTab === 'PAYMENTS' && styles.tabButtonTextActive,
                  ]}
                >
                  {t('labour.recentPayments', { defaultValue: 'Payments' })} ({paymentItems.length})
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => setActiveTab('LEDGER')}
                style={[styles.tabButton, activeTab === 'LEDGER' && styles.tabButtonActive]}
              >
                <Text
                  style={[styles.tabButtonText, activeTab === 'LEDGER' && styles.tabButtonTextActive]}
                >
                  {t('labour.ledger', { defaultValue: 'Ledger' })} ({ledgerItems.length})
                </Text>
              </PressableMotion>
            </View>
          </MotionView>

          {/* 5. Tab Content */}
          <MotionView delay={80} duration={240} translateY={4}>
            {activeTab === 'WORK' && (
              <View style={styles.listSection}>
                {workQuery.isLoading ? (
                  <ActivityIndicator size="small" color="#0D8A58" style={styles.loader} />
                ) : workItems.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <HardHat size={32} color="#94A3B8" strokeWidth={2} />
                    <Text style={styles.emptyText}>No work entries recorded yet.</Text>
                  </View>
                ) : (
                  workItems.slice(0, 15).map((item) => (
                    <View key={item.id} style={styles.entryCard}>
                      <View style={styles.entryTopRow}>
                        <View style={styles.entryTitleCol}>
                          <Text style={styles.entryTitle}>
                            {item.labourCategory?.name ?? item.workType.replace('_', ' ')}
                          </Text>
                          <Text style={styles.entryDate}>
                            {formatDate(item.workDate, locale)}
                            {item.entryMode ? ` • ${item.entryMode.replace('_', ' ')}` : ''}
                          </Text>
                        </View>
                        <View style={styles.entryAmountCol}>
                          <Text style={styles.entryAmount}>
                            {formatCurrencyINR(Number(item.finalAmount), locale)}
                          </Text>
                          <View
                            style={[
                              styles.statusPill,
                              item.status === 'ACTIVE'
                                ? styles.statusPillActive
                                : styles.statusPillReversed,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                item.status === 'ACTIVE'
                                  ? styles.statusPillTextActive
                                  : styles.statusPillTextReversed,
                              ]}
                            >
                              {item.status}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {item.remarks ? (
                        <Text style={styles.entryRemarks}>{item.remarks}</Text>
                      ) : null}

                      {item.status === 'ACTIVE' ? (
                        <PressableMotion
                          scaleOnPress={0.94}
                          onPress={() =>
                            router.push({
                              pathname: '/labour/reverse',
                              params: { kind: 'work', targetId: item.id },
                            })
                          }
                          style={styles.reverseActionRow}
                        >
                          <RotateCcw size={13} color="#DC2626" strokeWidth={2.2} />
                          <Text style={styles.reverseActionText}>
                            {t('labour.reverse', { defaultValue: 'Reverse Entry' })}
                          </Text>
                        </PressableMotion>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            )}

            {activeTab === 'PAYMENTS' && (
              <View style={styles.listSection}>
                {paymentsQuery.isLoading ? (
                  <ActivityIndicator size="small" color="#0D8A58" style={styles.loader} />
                ) : paymentItems.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <IndianRupee size={32} color="#94A3B8" strokeWidth={2} />
                    <Text style={styles.emptyText}>No payments recorded yet.</Text>
                  </View>
                ) : (
                  paymentItems.slice(0, 15).map((item) => (
                    <View key={item.id} style={styles.entryCard}>
                      <View style={styles.entryTopRow}>
                        <View style={styles.entryTitleCol}>
                          <Text style={styles.entryTitle}>
                            {item.paymentMethod.replace('_', ' ')}
                          </Text>
                          <Text style={styles.entryDate}>
                            {formatDate(item.paymentDate, locale)}
                            {item.cashier?.user?.fullName
                              ? ` • By ${item.cashier.user.fullName}`
                              : ''}
                          </Text>
                        </View>
                        <View style={styles.entryAmountCol}>
                          <Text style={[styles.entryAmount, styles.entryAmountGreen]}>
                            {formatCurrencyINR(Number(item.amount), locale)}
                          </Text>
                          <View
                            style={[
                              styles.statusPill,
                              item.status === 'ACTIVE'
                                ? styles.statusPillActive
                                : styles.statusPillReversed,
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                item.status === 'ACTIVE'
                                  ? styles.statusPillTextActive
                                  : styles.statusPillTextReversed,
                              ]}
                            >
                              {item.status}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {item.remarks ? (
                        <Text style={styles.entryRemarks}>{item.remarks}</Text>
                      ) : null}

                      {item.status === 'ACTIVE' ? (
                        <PressableMotion
                          scaleOnPress={0.94}
                          onPress={() =>
                            router.push({
                              pathname: '/labour/reverse',
                              params: { kind: 'payment', targetId: item.id },
                            })
                          }
                          style={styles.reverseActionRow}
                        >
                          <RotateCcw size={13} color="#DC2626" strokeWidth={2.2} />
                          <Text style={styles.reverseActionText}>
                            {t('labour.reverse', { defaultValue: 'Reverse Payment' })}
                          </Text>
                        </PressableMotion>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            )}

            {activeTab === 'LEDGER' && (
              <View style={styles.listSection}>
                {ledgerQuery.isLoading ? (
                  <ActivityIndicator size="small" color="#0D8A58" style={styles.loader} />
                ) : ledgerItems.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <BookOpen size={32} color="#94A3B8" strokeWidth={2} />
                    <Text style={styles.emptyText}>No ledger entries available.</Text>
                  </View>
                ) : (
                  ledgerItems.slice(0, 25).map((item) => (
                    <View key={item.id} style={styles.ledgerCard}>
                      <View style={styles.ledgerHeaderRow}>
                        <View style={styles.ledgerTypeBox}>
                          <Text style={styles.ledgerTypeText}>{item.entryType}</Text>
                          <Text style={styles.ledgerDate}>
                            {formatDate(item.transactionDate, locale)}
                            {item.cashierName ? ` • ${item.cashierName}` : ''}
                          </Text>
                        </View>
                        <View style={styles.ledgerBalanceBox}>
                          <Text style={styles.ledgerBalanceLabel}>Balance After</Text>
                          <Text style={styles.ledgerBalanceValue}>
                            {formatCurrencyINR(Number(item.balanceAfter), locale)}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.ledgerFlowRow}>
                        {Number(item.workAmount) > 0 ? (
                          <Text style={styles.ledgerWorkDebit}>
                            Work: +{formatCurrencyINR(Number(item.workAmount), locale)}
                          </Text>
                        ) : null}
                        {Number(item.paidAmount) > 0 ? (
                          <Text style={styles.ledgerPaidCredit}>
                            Paid: -{formatCurrencyINR(Number(item.paidAmount), locale)}
                          </Text>
                        ) : null}
                      </View>

                      {item.remarks ? (
                        <Text style={styles.ledgerRemarks}>{item.remarks}</Text>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            )}
          </MotionView>

          <View style={styles.bottomSpacer} />
        </ScrollView>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  screenSafeArea: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 32,
    gap: 14,
  },

  // Hero Balance Card
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    gap: 8,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeActive: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgeInactive: {
    backgroundColor: '#F1F5F9',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadgeTextActive: {
    color: '#15803D',
  },
  statusBadgeTextInactive: {
    color: '#64748B',
  },
  heroAmount: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginVertical: 4,
  },
  amountDue: {
    color: '#DC2626',
  },
  amountAdvance: {
    color: '#0D8A58',
  },
  amountSettled: {
    color: '#0F172A',
  },

  // Sub Metrics Grid
  metricsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginTop: 6,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricLabel: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '500',
  },
  metricValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },

  // Action Shortcuts
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtnPrimary: {
    flex: 1,
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  actionBtnSecondary: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  actionIconCircleMint: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconCircleDark: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: {
    flex: 1,
    gap: 1,
  },
  actionTitlePrimary: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionTitleWhite: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionSubtext: {
    fontSize: 10.5,
    color: '#64748B',
  },
  actionSubtextWhite: {
    fontSize: 10.5,
    color: '#DCFCE7',
  },

  // Tabs
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  tabButtonTextActive: {
    color: '#0D8A58',
    fontWeight: '700',
  },

  // List Sections
  listSection: {
    gap: 10,
  },
  loader: {
    paddingVertical: 24,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },

  // Entry Cards
  entryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  entryTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  entryTitleCol: {
    flex: 1,
    gap: 2,
  },
  entryTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  entryDate: {
    fontSize: 11,
    color: '#64748B',
  },
  entryAmountCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  entryAmount: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  entryAmountGreen: {
    color: '#0D8A58',
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusPillActive: {
    backgroundColor: '#DCFCE7',
  },
  statusPillReversed: {
    backgroundColor: '#FEE2E2',
  },
  statusPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  statusPillTextActive: {
    color: '#15803D',
  },
  statusPillTextReversed: {
    color: '#DC2626',
  },
  entryRemarks: {
    fontSize: 11.5,
    color: '#475569',
    backgroundColor: '#F8FAFC',
    padding: 6,
    borderRadius: 6,
  },
  reverseActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  reverseActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },

  // Ledger Cards
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  ledgerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ledgerTypeBox: {
    flex: 1,
    gap: 2,
  },
  ledgerTypeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  ledgerDate: {
    fontSize: 11,
    color: '#64748B',
  },
  ledgerBalanceBox: {
    alignItems: 'flex-end',
    gap: 1,
  },
  ledgerBalanceLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '500',
  },
  ledgerBalanceValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  ledgerFlowRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ledgerWorkDebit: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  ledgerPaidCredit: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D8A58',
  },
  ledgerRemarks: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
  },
  bottomSpacer: {
    height: 20,
  },
});
