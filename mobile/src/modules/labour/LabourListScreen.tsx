import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Banknote,
  Boxes,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  HardHat,
  History,
  Layers,
  PeopleHeaderIllustration,
  Phone,
  Plus,
  Receipt,
  Search,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from '@/design-system/components/BrickIcons';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR } from '@/core/i18n';
import { managementApi, type PlantOption } from '@/modules/management/api';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { labourApi } from './api';
import { labourBalance } from './model';
import { useLabourOptions } from './useLabourOptions';

type FilterTab = 'ALL' | 'ACTIVE' | 'DUE' | 'ADVANCE' | 'SETTLED';

function capitalizeName(name?: string | null): string {
  if (!name) return 'Worker';
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function getInitials(name?: string | null): string {
  if (!name) return 'LB';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LB';
  const first = parts[0] ? parts[0].charAt(0) : '';
  const second = parts.length > 1 && parts[1] ? parts[1].charAt(0) : (parts[0] ? parts[0].charAt(1) : '');
  return (first + second).toUpperCase() || 'LB';
}

export function LabourListScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const syncSummary = useAppStore((s) => s.sync);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const { labours, categories } = useLabourOptions();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  // Durable plant options for plant context
  const plantOptions = useDurableOptions<PlantOption[]>({
    namespace: 'production:plants',
    queryKey: ['masters', 'plants'],
    queryFn: managementApi.plants,
    empty: [],
  });
  const activePlants = plantOptions.data ?? [];
  const currentPlant = activePlants.find((p) => p.id === activePlantId);

  // Live overview analytics query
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
        overviewQuery.refetch(),
      ]);
    } catch {
      // Graceful offline fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc, overviewQuery]);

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

  const totalAdvancePaid = useMemo(() => {
    return labours.reduce((acc, l) => {
      const b = labourBalance(Number(l.accountSummary?.currentOutstanding ?? l.openingBalance ?? 0));
      return b.kind === 'ADVANCE' ? acc + b.amount : acc;
    }, 0);
  }, [labours]);

  const todayWorkAmount = overviewQuery.data?.todayWorkAmount ?? 0;
  const todayWorkedCount = overviewQuery.data?.todayWorkedCount ?? 0;
  const todayPaymentsAmount = overviewQuery.data?.todayPaymentsAmount ?? 0;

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

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent} scroll={false}>
      {/* 1. Curved Mint Screen Header */}
      <BrickScreenHeader
        title={t('labour.title', { defaultValue: 'Labour' })}
        subtitle={t('people.labourDescription', {
          defaultValue: 'Manage labour, shifts and wage ledger',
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
            {/* 2. Top Sync / Status Bar */}
            <MotionView delay={15} duration={240} translateY={4}>
              <View style={s.syncStatusBar}>
                {currentPlant ? (
                  <View style={s.plantContextBadge}>
                    <Building2 size={12} color="#059669" strokeWidth={2.2} />
                    <Text style={s.plantContextText} numberOfLines={1}>
                      {currentPlant.name}
                    </Text>
                  </View>
                ) : (
                  <View style={s.syncHealthPill}>
                    <View style={s.syncPulseDot} />
                    <Text style={s.syncStatusHealthText}>
                      Sync: <Text style={s.syncBold}>Healthy</Text>
                    </Text>
                  </View>
                )}

                <View style={s.syncCountersRow}>
                  <View style={s.syncPulseDot} />
                  <Text style={s.syncCounterText}>
                    {syncSummary.pending > 0 ? (
                      <>Queued: <Text style={s.syncBold}>{syncSummary.pending}</Text> • </>
                    ) : null}
                    Synced: <Text style={s.syncBold}>Live</Text>
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* 3. Top KPI Metric Summary Grid (Admin Parity) */}
            <MotionView delay={30} duration={260} translateY={6}>
              <View style={s.kpiGridCard}>
                <View style={s.kpiRow}>
                  {/* Metric 1: Active Labour */}
                  <View style={s.kpiItem}>
                    <View style={[s.kpiIconWrapper, { backgroundColor: '#F3E8FF' }]}>
                      <Users size={16} color="#7E22CE" strokeWidth={2.2} />
                    </View>
                    <Text style={s.kpiLabel}>
                      {t('labour.activeLabour', { defaultValue: 'Active Labour' })}
                    </Text>
                    <Text style={s.kpiValue}>
                      {activeLabourCount}{' '}
                      <Text style={s.kpiValueSub}>/ {labours.length}</Text>
                    </Text>
                  </View>

                  <View style={s.kpiDividerVertical} />

                  {/* Metric 2: Today Worked */}
                  <View style={s.kpiItem}>
                    <View style={[s.kpiIconWrapper, { backgroundColor: '#E0F2FE' }]}>
                      <Clock size={16} color="#0284C7" strokeWidth={2.2} />
                    </View>
                    <Text style={s.kpiLabel}>
                      {t('labour.todayWorked', { defaultValue: 'Today Worked' })}
                    </Text>
                    <Text style={[s.kpiValue, { color: '#0284C7' }]}>
                      {todayWorkedCount} <Text style={s.kpiValueSub}>workers</Text>
                    </Text>
                  </View>
                </View>

                <View style={s.kpiDividerHorizontal} />

                <View style={s.kpiRow}>
                  {/* Metric 3: Today Work Cost */}
                  <View style={s.kpiItem}>
                    <View style={[s.kpiIconWrapper, { backgroundColor: '#DCFCE7' }]}>
                      <Receipt size={16} color="#059669" strokeWidth={2.2} />
                    </View>
                    <Text style={s.kpiLabel}>
                      {t('labour.todayWork', { defaultValue: "Today's Work Cost" })}
                    </Text>
                    <Text style={[s.kpiValue, { color: '#059669' }]}>
                      {formatCurrencyINR(todayWorkAmount, locale)}
                    </Text>
                  </View>

                  <View style={s.kpiDividerVertical} />

                  {/* Metric 4: Total Outstanding / Advance */}
                  <View style={s.kpiItem}>
                    <View
                      style={[
                        s.kpiIconWrapper,
                        { backgroundColor: totalOutstandingDue > 0 ? '#FEE2E2' : '#DCFCE7' },
                      ]}
                    >
                      {totalOutstandingDue > 0 ? (
                        <AlertCircle size={16} color="#DC2626" strokeWidth={2.2} />
                      ) : (
                        <Wallet size={16} color="#059669" strokeWidth={2.2} />
                      )}
                    </View>
                    <Text style={s.kpiLabel}>
                      {totalOutstandingDue > 0
                        ? t('labour.totalOutstanding', { defaultValue: 'Total Due' })
                        : t('labour.totalAdvance', { defaultValue: 'Total Advance' })}
                    </Text>
                    <Text
                      style={[
                        s.kpiValue,
                        { color: totalOutstandingDue > 0 ? '#DC2626' : '#059669' },
                      ]}
                    >
                      {formatCurrencyINR(
                        totalOutstandingDue > 0 ? totalOutstandingDue : totalAdvancePaid,
                        locale
                      )}
                    </Text>
                  </View>
                </View>
              </View>
            </MotionView>

            {/* 4. Quick Action Hub (Without Labour Reports Link) */}
            <MotionView delay={50} duration={260} translateY={6}>
              <View style={s.sectionHeaderRow}>
                <Text style={s.sectionTitle}>
                  {t('labour.quickActions', { defaultValue: 'Quick actions' })}
                </Text>
                {/* Work Log Shortcut Link (Admin Parity) */}
                <PressableMotion
                  scaleOnPress={0.94}
                  onPress={() => router.push('/production/labour')}
                  style={s.historyLinkBtn}
                  accessibilityRole="button"
                >
                  <History size={13} color="#078A45" strokeWidth={2.2} />
                  <Text style={s.historyLinkText}>
                    {t('labour.workHistory', { defaultValue: 'Work logs' })}
                  </Text>
                  <ChevronRight size={13} color="#078A45" strokeWidth={2.2} />
                </PressableMotion>
              </View>

              <View style={s.actionGrid}>
                {/* CTA 1: Record Work */}
                <PressableMotion
                  scaleOnPress={0.97}
                  style={[s.actionCard, s.actionCardHero]}
                  onPress={() => router.push('/labour/work')}
                  accessibilityRole="button"
                  accessibilityLabel="Record work"
                >
                  <View style={s.actionCardTop}>
                    <View style={[s.actionIconBox, s.actionIconBoxHero]}>
                      <HardHat size={20} color="#FFFFFF" strokeWidth={2.2} />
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
                      <UserPlus size={20} color="#078A45" strokeWidth={2.2} />
                    </View>
                    <View style={s.chevronBox}>
                      <ChevronRight size={14} color="#94A3B8" strokeWidth={2.2} />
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
                      <Wallet size={20} color="#EA580C" strokeWidth={2.2} />
                    </View>
                    <View style={s.chevronBox}>
                      <ChevronRight size={14} color="#94A3B8" strokeWidth={2.2} />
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
                      <Layers size={20} color="#7C3AED" strokeWidth={2.2} />
                    </View>
                    <View style={s.chevronBox}>
                      <ChevronRight size={14} color="#94A3B8" strokeWidth={2.2} />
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

            {/* 5. Directory Search & Filters (Zero Emojis, Pure Lucide) */}
            <MotionView delay={70} duration={260} translateY={6}>
              <View style={[s.sectionHeaderRow, { marginTop: 18 }]}>
                <Text style={s.sectionTitle}>
                  {t('labour.directory', { defaultValue: 'Workforce Directory' })}
                </Text>
                <Text style={s.sectionCountBadge}>
                  {filteredLabours.length} {t('common.workers', { defaultValue: 'workers' })}
                </Text>
              </View>

              {/* Search Bar Input */}
              <View style={s.searchBarWrapper}>
                <Search size={15} color="#64748B" strokeWidth={2.2} />
                <TextInput
                  style={s.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={t('labour.searchPlaceholder', {
                    defaultValue: 'Search worker name, phone or skill…',
                  })}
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
                    <X size={13} color="#64748B" strokeWidth={2.2} />
                  </PressableMotion>
                ) : null}
              </View>

              {/* Status Filter Tabs (Horizontal Scroll with Clean Count Badges) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.tabsScrollContent}
                style={s.tabsScrollView}
              >
                {[
                  { key: 'ALL' as const, label: t('common.all', { defaultValue: 'All' }), count: tabCounts.all },
                  { key: 'ACTIVE' as const, label: t('labour.active', { defaultValue: 'Active' }), count: tabCounts.active },
                  { key: 'DUE' as const, label: t('labour.due', { defaultValue: 'Labour due' }), count: tabCounts.due },
                  { key: 'ADVANCE' as const, label: t('labour.advance', { defaultValue: 'Advance' }), count: tabCounts.advance },
                  { key: 'SETTLED' as const, label: t('labour.settled', { defaultValue: 'Settled' }), count: tabCounts.settled },
                ].map((tab) => {
                  const isSelected = activeTab === tab.key;
                  return (
                    <PressableMotion
                      key={tab.key}
                      scaleOnPress={0.94}
                      style={[s.tabPill, isSelected && s.tabPillActive]}
                      onPress={() => setActiveTab(tab.key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text style={[s.tabPillText, isSelected && s.tabPillTextActive]}>
                        {tab.label}
                      </Text>
                      <View style={[s.tabCountBadge, isSelected && s.tabCountBadgeActive]}>
                        <Text style={[s.tabCountText, isSelected && s.tabCountTextActive]}>
                          {tab.count}
                        </Text>
                      </View>
                    </PressableMotion>
                  );
                })}
              </ScrollView>
            </MotionView>
          </View>
        }
        ListEmptyComponent={
          <View style={s.emptyContainer}>
            <View style={s.emptyIconCircle}>
              <HardHat size={32} color="#078A45" strokeWidth={2.2} />
            </View>
            <Text style={s.emptyTitle}>
              {searchQuery
                ? t('labour.noMatchingLabourers', { defaultValue: 'No labourers match your search' })
                : t('labour.noLabourersYet', { defaultValue: 'No labourers registered yet' })}
            </Text>
            <Text style={s.emptyDesc}>
              {searchQuery
                ? t('labour.tryChangingSearch', {
                    defaultValue: 'Try changing keywords or clearing the filter.',
                  })
                : t('labour.addFirstLabourerDesc', {
                    defaultValue: 'Add your workforce to track attendance, piece rates and wage ledgers.',
                  })}
            </Text>
            {!searchQuery ? (
              <PressableMotion
                scaleOnPress={0.96}
                style={s.emptyAddBtn}
                onPress={() => router.push('/labour/new')}
                accessibilityRole="button"
              >
                <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={s.emptyAddBtnText}>
                  {t('labour.add', { defaultValue: 'Add labourer' })}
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
                          {capitalizeName(item.name)}
                        </Text>
                        {item.status === 'INACTIVE' ? (
                          <View style={s.inactiveBadge}>
                            <Text style={s.inactiveBadgeText}>Inactive</Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={s.workerMetaRow}>
                        <Text style={s.workerCategoryText} numberOfLines={1}>
                          {item.defaultLabourCategory?.name ||
                            t('labour.generalWork', { defaultValue: 'General Labour' })}
                        </Text>
                        {item.mobile ? (
                          <View style={s.workerPhoneRow}>
                            <View style={s.metaBullet} />
                            <Phone size={11} color="#64748B" strokeWidth={2} />
                            <Text style={s.workerPhoneText}>{item.mobile}</Text>
                          </View>
                        ) : null}
                      </View>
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
                          : t('labour.due', { defaultValue: 'Labour due' })}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Card Footer: Rate & Quick Actions */}
                <View style={s.cardFooterRow}>
                  {item.defaultDailyRate != null ? (
                    <View style={s.ratePill}>
                      <Text style={s.ratePillText}>
                        ₹{item.defaultDailyRate}/day
                      </Text>
                    </View>
                  ) : (
                    <View style={s.ratePill}>
                      <Text style={s.ratePillText}>Piece-rate</Text>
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
                      <Plus size={11} color="#078A45" strokeWidth={2.5} />
                      <Text style={s.cardActionBtnPrimaryText}>Work</Text>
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
                      <Banknote size={11} color="#D97706" strokeWidth={2.2} />
                      <Text style={s.cardActionBtnSecondaryText}>Pay</Text>
                    </PressableMotion>

                    <View style={s.cardArrow}>
                      <ChevronRight size={14} color="#94A3B8" strokeWidth={2.2} />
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
    gap: 10,
  },
  headerSection: {
    paddingTop: 12,
    paddingBottom: 4,
  },

  /* 2. Top Sync / Status Bar */
  syncStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 10,
    gap: 8,
  },
  plantContextBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    flexShrink: 1,
  },
  plantContextText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  syncHealthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncStatusHealthText: {
    fontSize: 11,
    color: '#64748B',
  },
  syncBold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  syncCountersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  syncCounterText: {
    fontSize: 11,
    color: '#64748B',
  },
  syncPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },

  /* 3. Top KPI Metric Summary Grid (Admin Parity) */
  kpiGridCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 12,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 10,
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconWrapper: {
    width: 30,
    height: 30,
    borderRadius: 15,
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
  kpiDividerVertical: {
    width: 1,
    height: 34,
    backgroundColor: '#F1F5F9',
  },
  kpiDividerHorizontal: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sectionCountBadge: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  historyLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#ECFDF5',
  },
  historyLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#078A45',
  },

  /* Quick Actions Grid */
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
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
  },
  actionCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  actionIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconBoxHero: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  badgePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  badgePillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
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
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  actionCardTitleHero: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  actionCardDesc: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#64748B',
  },
  actionCardDescHero: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#E8F8F0',
  },

  /* Search & Filters */
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearSearchBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsScrollView: {
    marginBottom: 8,
    marginHorizontal: -16,
  },
  tabsScrollContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillActive: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  tabPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  tabPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  tabCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5.5,
    paddingVertical: 1,
    borderRadius: 8,
    minWidth: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  tabCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  tabCountTextActive: {
    color: '#FFFFFF',
  },

  /* Labour Card */
  labourCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 12,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  workerAvatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#059669',
  },
  workerInfoCol: {
    flex: 1,
    gap: 2,
  },
  nameWithStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  workerName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  inactiveBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
  inactiveBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  workerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  workerCategoryText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  metaBullet: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
  },
  workerPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  workerPhoneText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },

  /* Balance Col */
  balanceCol: {
    alignItems: 'flex-end',
  },
  balanceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
  },
  balanceBadgeDue: {
    backgroundColor: '#FEE2E2',
  },
  balanceBadgeAdvance: {
    backgroundColor: '#E0E7FF',
  },
  balanceBadgeSettled: {
    backgroundColor: '#F1F5F9',
  },
  balanceBadgeAmount: {
    fontSize: 12,
    fontWeight: '800',
  },
  balanceBadgeLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 1,
  },
  balanceTextDue: {
    color: '#DC2626',
  },
  balanceLabelDue: {
    color: '#DC2626',
  },
  balanceTextAdvance: {
    color: '#4338CA',
  },
  balanceLabelAdvance: {
    color: '#4338CA',
  },
  balanceTextSettled: {
    color: '#64748B',
  },
  balanceLabelSettled: {
    color: '#64748B',
  },

  /* Card Footer */
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
    paddingTop: 8,
  },
  ratePill: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  ratePillText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardActionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 0.8,
    borderColor: '#A7F3D0',
  },
  cardActionBtnPrimaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#078A45',
  },
  cardActionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 0.8,
    borderColor: '#FDE68A',
  },
  cardActionBtnSecondaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D97706',
  },
  cardArrow: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Empty State */
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 14,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#078A45',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
