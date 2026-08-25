import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  IconCalendar,
  IconChevronRight,
  IconHardHat,
  IconLabourWorkerOutline,
  IconOpenBook,
  IconTrendLine,
  IconWallet,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR } from '@/core/i18n';
import { labourApi } from './api';
import { labourBalance } from './model';
import { useLabourOptions } from './useLabourOptions';

type FilterTab = 'ALL' | 'ACTIVE' | 'DUE' | 'ADVANCE' | 'SETTLED';

export function LabourListScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const { labours, categories } = useLabourOptions();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  // TanStack Query for live overview analytics
  const overviewQuery = useQuery({
    queryKey: ['labour', 'overview', activePlantId],
    queryFn: () => labourApi.overview(activePlantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour'] }),
        qc.invalidateQueries({ queryKey: ['production', 'labour'] }),
      ]);
    } catch {
      // Graceful offline fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc]);

  // Derived financial metrics
  const activeLabourCount = useMemo(
    () => labours.filter((x) => x.status === 'ACTIVE').length,
    [labours]
  );

  const totalOutstandingDue = useMemo(() => {
    return labours.reduce((acc, l) => {
      const b = labourBalance(Number(l.accountSummary?.currentOutstanding ?? l.openingBalance ?? 0));
      return b.kind === 'DUE' ? acc + b.amount : acc;
    }, 0);
  }, [labours]);

  const todayWorkAmount = overviewQuery.data?.todayWorkAmount ?? 0;

  // Filtered labour directory
  const filteredLabours = useMemo(() => {
    let list = labours;

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((item) => {
        const nameMatch = item.name?.toLowerCase().includes(q);
        const mobileMatch = item.mobile?.includes(q);
        const catMatch = item.defaultLabourCategory?.name?.toLowerCase().includes(q);
        return nameMatch || mobileMatch || catMatch;
      });
    }

    // Status / balance tab filter
    if (activeTab === 'ACTIVE') {
      list = list.filter((x) => x.status === 'ACTIVE');
    } else if (activeTab === 'DUE') {
      list = list.filter((x) => {
        const b = labourBalance(Number(x.accountSummary?.currentOutstanding ?? x.openingBalance ?? 0));
        return b.kind === 'DUE' && b.amount > 0;
      });
    } else if (activeTab === 'ADVANCE') {
      list = list.filter((x) => {
        const b = labourBalance(Number(x.accountSummary?.currentOutstanding ?? x.openingBalance ?? 0));
        return b.kind === 'ADVANCE' && b.amount > 0;
      });
    } else if (activeTab === 'SETTLED') {
      list = list.filter((x) => {
        const b = labourBalance(Number(x.accountSummary?.currentOutstanding ?? x.openingBalance ?? 0));
        return b.kind === 'SETTLED' || b.amount === 0;
      });
    }

    return list;
  }, [labours, searchQuery, activeTab]);

  // Counts for tabs
  const tabCounts = useMemo(() => {
    let due = 0;
    let adv = 0;
    let setl = 0;
    let act = 0;
    for (const l of labours) {
      if (l.status === 'ACTIVE') act++;
      const b = labourBalance(Number(l.accountSummary?.currentOutstanding ?? l.openingBalance ?? 0));
      if (b.kind === 'DUE' && b.amount > 0) due++;
      else if (b.kind === 'ADVANCE' && b.amount > 0) adv++;
      else setl++;
    }
    return { all: labours.length, active: act, due, advance: adv, settled: setl };
  }, [labours]);

  // Labourer initial helper
  const getInitials = (name: string) => {
    if (!name) return 'LB';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'LB';
  };

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent} scroll={false}>
      {/* 1. Curved Mint Header */}
      <BrickScreenHeader
        title={t('labour.title', { defaultValue: 'Labour' })}
        subtitle={t('people.labourDescription', {
          defaultValue: 'Workforce directory, daily wages & settlements',
        })}
        illustration={<PeopleHeaderIllustration width={130} height={98} />}
        showBack={true}
        delay={0}
      />

      <FlatList
        data={filteredLabours}
        keyExtractor={(x) => x.id}
        initialNumToRender={12}
        windowSize={7}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={['#078A45']} />
        }
        contentContainerStyle={s.listContent}
        ListHeaderComponent={
          <View style={s.headerSection}>
            {/* 2. Top KPI Metric Summary Bar */}
            <MotionView delay={30} duration={260} translateY={6}>
              <View style={s.kpiCard}>
                <View style={s.kpiItem}>
                  <View style={s.kpiIconWrapper}>
                    <IconHardHat size={18} color="#078A45" />
                  </View>
                  <Text style={s.kpiLabel}>
                    {t('labour.activeLabour', { defaultValue: 'Active Workers' })}
                  </Text>
                  <Text style={s.kpiValue}>
                    {activeLabourCount}{' '}
                    <Text style={s.kpiValueSub}>/ {labours.length}</Text>
                  </Text>
                </View>

                <View style={s.kpiDivider} />

                <View style={s.kpiItem}>
                  <View style={[s.kpiIconWrapper, { backgroundColor: '#E0F2FE' }]}>
                    <IconCalendar size={18} color="#0284C7" />
                  </View>
                  <Text style={s.kpiLabel}>
                    {t('labour.todayWork', { defaultValue: 'Today Wages' })}
                  </Text>
                  <Text style={[s.kpiValue, { color: '#0284C7' }]}>
                    {formatCurrencyINR(todayWorkAmount, locale)}
                  </Text>
                </View>

                <View style={s.kpiDivider} />

                <View style={s.kpiItem}>
                  <View style={[s.kpiIconWrapper, { backgroundColor: '#FEE2E2' }]}>
                    <IconWallet size={18} color="#DC2626" />
                  </View>
                  <Text style={s.kpiLabel}>
                    {t('labour.totalOutstanding', { defaultValue: 'Total Due' })}
                  </Text>
                  <Text style={[s.kpiValue, { color: totalOutstandingDue > 0 ? '#DC2626' : '#078A45' }]}>
                    {formatCurrencyINR(totalOutstandingDue, locale)}
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* 3. Quick Action Hub (Sleek SaaS 2x2 Grid) */}
            <MotionView delay={60} duration={260} translateY={6}>
              <View style={s.sectionHeaderRow}>
                <Text style={s.sectionTitle}>
                  {t('labour.quickActions', { defaultValue: 'Quick actions' })}
                </Text>
                <PressableMotion
                  scaleOnPress={0.94}
                  onPress={() => router.push('/labour/reports')}
                  style={s.reportsLinkBtn}
                  accessibilityRole="button"
                >
                  <IconTrendLine size={14} color="#078A45" />
                  <Text style={s.reportsLinkText}>
                    {t('labour.reports', { defaultValue: 'Reports' })}
                  </Text>
                </PressableMotion>
              </View>

              <View style={s.actionGrid}>
                {/* Hero CTA: Record Work */}
                <PressableMotion
                  scaleOnPress={0.97}
                  style={[s.actionCard, s.actionCardHero]}
                  onPress={() => router.push('/labour/work')}
                  accessibilityRole="button"
                  accessibilityLabel="Record work"
                >
                  <View style={s.actionCardTop}>
                    <View style={[s.actionIconBox, s.actionIconBoxHero]}>
                      <IconHardHat size={22} color="#FFFFFF" />
                    </View>
                    <View style={s.badgePill}>
                      <Text style={s.badgePillText}>+ Shift</Text>
                    </View>
                  </View>
                  <Text style={s.actionCardTitleHero}>
                    {t('labour.recordWork', { defaultValue: 'Record work' })}
                  </Text>
                  <Text style={s.actionCardDescHero}>
                    Log daily shifts & piece work
                  </Text>
                </PressableMotion>

                {/* CTA 2: Add Labourer */}
                <PressableMotion
                  scaleOnPress={0.97}
                  style={s.actionCard}
                  onPress={() => router.push('/labour/new')}
                  accessibilityRole="button"
                  accessibilityLabel="Add labourer"
                >
                  <View style={s.actionCardTop}>
                    <View style={[s.actionIconBox, { backgroundColor: '#E8F8F0' }]}>
                      <IconLabourWorkerOutline size={22} color="#078A45" />
                    </View>
                    <View style={s.chevronBox}>
                      <IconChevronRight size={14} color="#94A3B8" />
                    </View>
                  </View>
                  <Text style={s.actionCardTitle}>
                    {t('labour.add', { defaultValue: 'Add labourer' })}
                  </Text>
                  <Text style={s.actionCardDesc}>
                    Register new worker profile
                  </Text>
                </PressableMotion>

                {/* CTA 3: Labour Payment */}
                <PressableMotion
                  scaleOnPress={0.97}
                  style={s.actionCard}
                  onPress={() => router.push('/labour/payments')}
                  accessibilityRole="button"
                  accessibilityLabel="Labour payment"
                >
                  <View style={s.actionCardTop}>
                    <View style={[s.actionIconBox, { backgroundColor: '#FFF4EC' }]}>
                      <IconWallet size={22} color="#EA580C" />
                    </View>
                    <View style={s.chevronBox}>
                      <IconChevronRight size={14} color="#94A3B8" />
                    </View>
                  </View>
                  <Text style={s.actionCardTitle}>
                    {t('labour.payments', { defaultValue: 'Labour payment' })}
                  </Text>
                  <Text style={s.actionCardDesc}>
                    Pay advances & clear dues
                  </Text>
                </PressableMotion>

                {/* CTA 4: Work Categories */}
                <PressableMotion
                  scaleOnPress={0.97}
                  style={s.actionCard}
                  onPress={() => router.push('/labour/categories')}
                  accessibilityRole="button"
                  accessibilityLabel="Work categories"
                >
                  <View style={s.actionCardTop}>
                    <View style={[s.actionIconBox, { backgroundColor: '#F5F3FF' }]}>
                      <IconOpenBook size={22} color="#7C3AED" />
                    </View>
                    <View style={s.chevronBox}>
                      <IconChevronRight size={14} color="#94A3B8" />
                    </View>
                  </View>
                  <Text style={s.actionCardTitle}>
                    {t('labour.categories', { defaultValue: 'Work categories' })}
                  </Text>
                  <Text style={s.actionCardDesc}>
                    Setup tasks & standard rates
                  </Text>
                </PressableMotion>
              </View>
            </MotionView>

            {/* 4. Directory Search & Filters */}
            <MotionView delay={90} duration={260} translateY={6}>
              <View style={[s.sectionHeaderRow, { marginTop: 22 }]}>
                <Text style={s.sectionTitle}>
                  {t('labour.directory', { defaultValue: 'Workforce Directory' })}
                </Text>
                <Text style={s.sectionCountBadge}>
                  {filteredLabours.length} {t('common.workers', { defaultValue: 'workers' })}
                </Text>
              </View>

              {/* Search Bar Input */}
              <View style={s.searchBarWrapper}>
                <Text style={s.searchIcon}>🔍</Text>
                <TextInput
                  style={s.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={t('labour.searchPlaceholder', { defaultValue: 'Search worker name, phone or skill…' })}
                  placeholderTextColor="#94A3B8"
                  clearButtonMode="while-editing"
                />
                {searchQuery.length > 0 ? (
                  <PressableMotion
                    scaleOnPress={0.88}
                    onPress={() => setSearchQuery('')}
                    style={s.clearSearchBtn}
                    accessibilityRole="button"
                  >
                    <Text style={s.clearSearchText}>✕</Text>
                  </PressableMotion>
                ) : null}
              </View>

              {/* Status Filter Tabs */}
              <View style={s.tabsRow}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.tabPill, activeTab === 'ALL' && s.tabPillActive]}
                  onPress={() => setActiveTab('ALL')}
                >
                  <Text style={[s.tabPillText, activeTab === 'ALL' && s.tabPillTextActive]}>
                    {t('common.all', { defaultValue: 'All' })} ({tabCounts.all})
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.tabPill, activeTab === 'ACTIVE' && s.tabPillActive]}
                  onPress={() => setActiveTab('ACTIVE')}
                >
                  <Text style={[s.tabPillText, activeTab === 'ACTIVE' && s.tabPillTextActive]}>
                    {t('labour.active', { defaultValue: 'Active' })} ({tabCounts.active})
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.tabPill, activeTab === 'DUE' && s.tabPillActive]}
                  onPress={() => setActiveTab('DUE')}
                >
                  <Text style={[s.tabPillText, activeTab === 'DUE' && s.tabPillTextActive]}>
                    {t('labour.due', { defaultValue: 'With Due' })} ({tabCounts.due})
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.tabPill, activeTab === 'ADVANCE' && s.tabPillActive]}
                  onPress={() => setActiveTab('ADVANCE')}
                >
                  <Text style={[s.tabPillText, activeTab === 'ADVANCE' && s.tabPillTextActive]}>
                    {t('labour.advance', { defaultValue: 'Advance' })} ({tabCounts.advance})
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.tabPill, activeTab === 'SETTLED' && s.tabPillActive]}
                  onPress={() => setActiveTab('SETTLED')}
                >
                  <Text style={[s.tabPillText, activeTab === 'SETTLED' && s.tabPillTextActive]}>
                    {t('labour.settled', { defaultValue: 'Settled' })} ({tabCounts.settled})
                  </Text>
                </PressableMotion>
              </View>
            </MotionView>
          </View>
        }
        ListEmptyComponent={
          <View style={s.emptyContainer}>
            <View style={s.emptyIconCircle}>
              <IconLabourWorkerOutline size={36} color="#078A45" />
            </View>
            <Text style={s.emptyTitle}>
              {searchQuery
                ? t('labour.noMatchingLabourers', { defaultValue: 'No labourers match your search' })
                : t('labour.noLabourersYet', { defaultValue: 'No labourers registered yet' })}
            </Text>
            <Text style={s.emptyDesc}>
              {searchQuery
                ? t('labour.tryChangingSearch', { defaultValue: 'Try changing keywords or clearing the filter.' })
                : t('labour.addFirstLabourerDesc', { defaultValue: 'Add your workforce to track attendance, piece rates and wage ledgers.' })}
            </Text>
            {!searchQuery ? (
              <PressableMotion
                scaleOnPress={0.96}
                style={s.emptyAddBtn}
                onPress={() => router.push('/labour/new')}
                accessibilityRole="button"
              >
                <Text style={s.emptyAddBtnText}>
                  + {t('labour.add', { defaultValue: 'Add labourer' })}
                </Text>
              </PressableMotion>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const b = labourBalance(
            Number(item.accountSummary?.currentOutstanding ?? item.openingBalance ?? 0)
          );
          const isSettled = b.kind === 'SETTLED' || b.amount === 0;
          const isAdvance = b.kind === 'ADVANCE';
          const isDue = b.kind === 'DUE' && b.amount > 0;

          return (
            <MotionView delay={20} duration={220} translateY={4}>
              <PressableMotion
                scaleOnPress={0.985}
                style={s.labourCard}
                onPress={() =>
                  router.push({ pathname: '/labour/[id]', params: { id: item.id } })
                }
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, balance ${b.kind} ${b.amount}`}
              >
                {/* Top Main Row */}
                <View style={s.cardTopRow}>
                  {/* Left: Avatar + Details */}
                  <View style={s.workerAvatarRow}>
                    <View style={s.avatarCircle}>
                      <Text style={s.avatarText}>{getInitials(item.name)}</Text>
                    </View>
                    <View style={s.workerInfoCol}>
                      <View style={s.nameWithStatusRow}>
                        <Text style={s.workerName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        {item.status === 'INACTIVE' ? (
                          <View style={s.inactiveBadge}>
                            <Text style={s.inactiveBadgeText}>Inactive</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={s.workerSubText} numberOfLines={1}>
                        {item.defaultLabourCategory?.name || t('labour.generalWork', { defaultValue: 'General Labour' })}
                        {item.mobile ? ` · 📞 ${item.mobile}` : ''}
                      </Text>
                    </View>
                  </View>

                  {/* Right: Balance Pill */}
                  <View style={s.balanceCol}>
                    <View
                      style={[
                        s.balanceBadge,
                        isSettled
                          ? s.balanceBadgeSettled
                          : isAdvance
                          ? s.balanceBadgeAdvance
                          : s.balanceBadgeDue,
                      ]}
                    >
                      <Text
                        style={[
                          s.balanceBadgeAmount,
                          isSettled
                            ? s.balanceTextSettled
                            : isAdvance
                            ? s.balanceTextAdvance
                            : s.balanceTextDue,
                        ]}
                      >
                        {formatCurrencyINR(b.amount, locale)}
                      </Text>
                      <Text
                        style={[
                          s.balanceBadgeLabel,
                          isSettled
                            ? s.balanceLabelSettled
                            : isAdvance
                            ? s.balanceLabelAdvance
                            : s.balanceLabelDue,
                        ]}
                      >
                        {isSettled
                          ? t('labour.settled', { defaultValue: 'Settled' })
                          : isAdvance
                          ? t('labour.advance', { defaultValue: 'Advance' })
                          : t('labour.due', { defaultValue: 'Due' })}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Card Footer: Quick Actions Bar */}
                <View style={s.cardFooterRow}>
                  {item.defaultDailyRate != null ? (
                    <View style={s.ratePill}>
                      <Text style={s.ratePillText}>
                        ₹{item.defaultDailyRate}/day
                      </Text>
                    </View>
                  ) : (
                    <View style={s.ratePill}>
                      <Text style={s.ratePillText}>Custom Rate</Text>
                    </View>
                  )}

                  <View style={s.cardActionsRow}>
                    {/* Log Work Button Shortcut */}
                    <PressableMotion
                      scaleOnPress={0.92}
                      style={s.cardActionBtnPrimary}
                      onPress={(e) => {
                        e.stopPropagation();
                        router.push({
                          pathname: '/labour/work',
                          params: { labourId: item.id },
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Record work for ${item.name}`}
                    >
                      <Text style={s.cardActionBtnPrimaryText}>+ Work</Text>
                    </PressableMotion>

                    {/* Pay Button Shortcut */}
                    <PressableMotion
                      scaleOnPress={0.92}
                      style={s.cardActionBtnSecondary}
                      onPress={(e) => {
                        e.stopPropagation();
                        router.push({
                          pathname: '/labour/payments',
                          params: { labourId: item.id },
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Record payment for ${item.name}`}
                    >
                      <Text style={s.cardActionBtnSecondaryText}>₹ Pay</Text>
                    </PressableMotion>

                    <View style={s.cardArrow}>
                      <IconChevronRight size={16} color="#94A3B8" />
                    </View>
                  </View>
                </View>
              </PressableMotion>
            </MotionView>
          );
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
    gap: 0,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 48,
    gap: 12,
  },
  headerSection: {
    paddingTop: 14,
    paddingBottom: 6,
  },

  /* 2. Top KPI Summary Card */
  kpiCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 16,
  },
  kpiItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  kpiValueSub: {
    fontSize: 11,
    fontWeight: '500',
    color: '#94A3B8',
  },
  kpiDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E2E8F0',
  },

  /* Section Title Row */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sectionCountBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  reportsLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#E8F8F0',
  },
  reportsLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#078A45',
  },

  /* 3. Quick Action Hub (2x2 Grid) */
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  actionCardHero: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
    shadowColor: '#078A45',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  actionCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconBoxHero: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  badgePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  chevronBox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  actionCardTitleHero: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  actionCardDesc: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 14,
  },
  actionCardDescHero: {
    fontSize: 11,
    color: '#C8EAD9',
    lineHeight: 14,
  },

  /* 4. Search & Filters */
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 10,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '600',
  },
  clearSearchBtn: {
    padding: 4,
  },
  clearSearchText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '800',
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  tabPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillActive: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
  },
  tabPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  tabPillTextActive: {
    color: '#FFFFFF',
  },

  /* Labour Card */
  labourCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  workerAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 8,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E8F8F0',
    borderWidth: 1.5,
    borderColor: '#C8EAD9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#078A45',
    letterSpacing: -0.2,
  },
  workerInfoCol: {
    flex: 1,
  },
  nameWithStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  workerName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  inactiveBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
  },
  inactiveBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#94A3B8',
  },
  workerSubText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },

  /* Balance Badge */
  balanceCol: {
    alignItems: 'flex-end',
  },
  balanceBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'flex-end',
    borderWidth: 1,
  },
  balanceBadgeSettled: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  balanceBadgeAdvance: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  balanceBadgeDue: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  balanceBadgeAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  balanceTextSettled: {
    color: '#15803D',
  },
  balanceTextAdvance: {
    color: '#1D4ED8',
  },
  balanceTextDue: {
    color: '#DC2626',
  },
  balanceBadgeLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  balanceLabelSettled: {
    color: '#16A34A',
  },
  balanceLabelAdvance: {
    color: '#2563EB',
  },
  balanceLabelDue: {
    color: '#EF4444',
  },

  /* Card Footer */
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  ratePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ratePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardActionBtnPrimary: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  cardActionBtnPrimaryText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#078A45',
  },
  cardActionBtnSecondary: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFF4EC',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  cardActionBtnSecondaryText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#EA580C',
  },
  cardArrow: {
    marginLeft: 2,
  },

  /* Empty State */
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
    marginBottom: 16,
  },
  emptyAddBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#078A45',
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
