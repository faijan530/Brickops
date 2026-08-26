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
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCalendar,
  IconChevronRight,
  IconHardHat,
  IconIndianRupee,
  IconLabourWorkerOutline,
  IconOpenBook,
  IconRotateCcw,
  IconWallet,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { labourApi } from './api';
import { labourBalance } from './model';

type DetailTab = 'WORK' | 'PAYMENTS' | 'LEDGER';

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
          title={labour?.name ?? t('labour.labourer', { defaultValue: 'Labour Profile' })}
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
                  <IconWallet
                    size={16}
                    color={
                      balance.kind === 'DUE'
                        ? '#DC2626'
                        : balance.kind === 'ADVANCE'
                        ? '#0D8A58'
                        : '#64748B'
                    }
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
                  <IconHardHat size={20} color="#0D8A58" />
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
                  <IconIndianRupee size={20} color="#FFFFFF" />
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
                    <IconHardHat size={32} color="#94A3B8" />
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
                          <IconRotateCcw size={14} color="#DC2626" />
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
                    <IconIndianRupee size={32} color="#94A3B8" />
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
                          <IconRotateCcw size={14} color="#DC2626" />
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
                    <IconOpenBook size={32} color="#94A3B8" />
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
    gap: 12,
  },

  // Hero Card
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeActive: {
    backgroundColor: '#ECFDF5',
  },
  statusBadgeInactive: {
    backgroundColor: '#F1F5F9',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusBadgeTextActive: {
    color: '#0D8A58',
  },
  statusBadgeTextInactive: {
    color: '#64748B',
  },
  heroAmount: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.6,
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
  metricsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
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

  // Actions Row
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 12,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  actionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 2,
  },
  actionIconCircleMint: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconCircleDark: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: {
    flex: 1,
  },
  actionTitlePrimary: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionTitleWhite: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionSubtext: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  actionSubtextWhite: {
    fontSize: 10.5,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 1,
  },

  // Tabs
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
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
    color: '#0F172A',
    fontWeight: '700',
  },

  // List Section
  listSection: {
    gap: 10,
  },
  loader: {
    marginVertical: 20,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '500',
  },

  // Entry Cards
  entryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 6,
  },
  entryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  entryTitleCol: {
    flex: 1,
  },
  entryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  entryDate: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  entryAmountCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  entryAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  entryAmountGreen: {
    color: '#0D8A58',
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillActive: {
    backgroundColor: '#ECFDF5',
  },
  statusPillReversed: {
    backgroundColor: '#FEF2F2',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusPillTextActive: {
    color: '#0D8A58',
  },
  statusPillTextReversed: {
    color: '#DC2626',
  },
  entryRemarks: {
    fontSize: 11.5,
    color: '#64748B',
    fontStyle: 'italic',
    marginTop: 2,
  },
  reverseActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    alignSelf: 'flex-start',
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 6,
    backgroundColor: '#FEF2F2',
  },
  reverseActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#DC2626',
  },

  // Ledger Cards
  ledgerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 6,
  },
  ledgerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ledgerTypeBox: {
    flex: 1,
  },
  ledgerTypeText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  ledgerDate: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  ledgerBalanceBox: {
    alignItems: 'flex-end',
  },
  ledgerBalanceLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  ledgerBalanceValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  ledgerFlowRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 2,
  },
  ledgerWorkDebit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },
  ledgerPaidCredit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0D8A58',
  },
  ledgerRemarks: {
    fontSize: 11.5,
    color: '#64748B',
    fontStyle: 'italic',
  },

  bottomSpacer: {
    height: 20,
  },
});
