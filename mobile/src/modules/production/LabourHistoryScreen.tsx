import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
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
  Building2,
  Calendar,
  Clock,
  HardHat,
  MessageSquare,
  Plus,
  Search,
  Tag,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { ProductionHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate } from '@/core/i18n';
import { managementApi, type PlantOption } from '@/modules/management/api';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { productionApi } from './api';

type FilterTab = 'ALL' | 'ACTIVE' | 'REVERSED';

function capitalizeName(name?: string | null): string {
  if (!name) return 'Labourer';
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function getInitials(name?: string | null): string {
  if (!name) return 'L';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'L';
  const first = parts[0] ? parts[0].charAt(0) : '';
  const second = parts.length > 1 && parts[1] ? parts[1].charAt(0) : (parts[0] ? parts[0].charAt(1) : '');
  return (first + second).toUpperCase() || 'L';
}

export function LabourHistoryScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const globalPlantId = useAppStore((s) => s.activePlantId);
  const setGlobalPlantId = useAppStore((s) => s.setActivePlantId);
  const syncSummary = useAppStore((s) => s.sync);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  // Plant options
  const plantOptions = useDurableOptions<PlantOption[]>({
    namespace: 'production:plants',
    queryKey: ['masters', 'plants'],
    queryFn: managementApi.plants,
    empty: [],
  });

  const activePlants = plantOptions.data ?? [];
  const [selectedPlantId, setSelectedPlantId] = useState<string>(globalPlantId ?? '');

  useEffect(() => {
    if (activePlants.length > 0) {
      if (!selectedPlantId || !activePlants.some((p) => p.id === selectedPlantId)) {
        const fallbackId =
          globalPlantId && activePlants.some((p) => p.id === globalPlantId)
            ? globalPlantId
            : (activePlants[0]?.id ?? '');
        if (fallbackId) {
          setSelectedPlantId(fallbackId);
          if (fallbackId !== globalPlantId) {
            setGlobalPlantId(fallbackId);
          }
        }
      }
    }
  }, [activePlants, globalPlantId, selectedPlantId, setGlobalPlantId]);

  const effectivePlantId = selectedPlantId || globalPlantId || '';

  const labourQuery = useQuery({
    queryKey: ['production', 'labour', effectivePlantId],
    queryFn: () => productionApi.labour(effectivePlantId || undefined),
  });

  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const entries = useMemo(() => {
    const data = labourQuery.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray((data as any).items)) return (data as any).items;
    return [];
  }, [labourQuery.data]);

  const totalAmount = useMemo(() => {
    return entries.reduce((acc: number, curr: any) => {
      if (curr.status === 'REVERSED') return acc;
      return acc + (Number(curr.finalAmount) || 0);
    }, 0);
  }, [entries]);

  const activeCount = useMemo(
    () => entries.filter((x: any) => x.status !== 'REVERSED').length,
    [entries]
  );

  const reversedCount = useMemo(
    () => entries.filter((x: any) => x.status === 'REVERSED').length,
    [entries]
  );

  const uniqueWorkersCount = useMemo(() => {
    const ids = new Set<string>();
    entries.forEach((x: any) => {
      if (x.labourId) ids.add(x.labourId);
      else if (x.labour?.name) ids.add(x.labour.name);
    });
    return ids.size;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    let list = entries;

    if (activeTab === 'ACTIVE') {
      list = list.filter((x: any) => x.status !== 'REVERSED');
    } else if (activeTab === 'REVERSED') {
      list = list.filter((x: any) => x.status === 'REVERSED');
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((item: any) => {
        const workerName = (item.labour?.name ?? '').toLowerCase();
        const catName = (item.labourCategory?.name ?? item.category?.name ?? '').toLowerCase();
        const remarks = (item.remarks ?? '').toLowerCase();
        return workerName.includes(q) || catName.includes(q) || remarks.includes(q);
      });
    }

    return list;
  }, [entries, activeTab, searchQuery]);

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Mint Screen Header */}
      <BrickScreenHeader
        title={t('production.labour', { defaultValue: 'Production labour' })}
        subtitle={t('production.labourDesc', {
          defaultValue: 'Track labour work entries\nand daily wages',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {/* 2. Sync / Offline Status Bar */}
        <MotionView delay={20} duration={240} translateY={4}>
          <View style={s.syncStatusBar}>
            <View style={s.syncStatusLeft}>
              <View style={s.syncPulseDot} />
              <Text style={s.syncStatusHealthText}>
                Sync health: <Text style={s.syncBold}>Healthy</Text>
              </Text>
            </View>
            <View style={s.syncCountersRow}>
              <Text style={s.syncCounterText}>
                Queued: <Text style={s.syncBold}>{syncSummary.pending}</Text>
              </Text>
              <View style={s.syncDivider} />
              <Text style={s.syncCounterText}>
                Synced: <Text style={s.syncBold}>Live</Text>
              </Text>
            </View>
          </View>
        </MotionView>

        {/* 3. Plant Switcher (if multiple plants) */}
        {activePlants.length > 1 ? (
          <MotionView delay={25} duration={240} translateY={4}>
            <View style={s.plantSection}>
              <Text style={s.sectionLabel}>
                {t('production.plant', { defaultValue: 'Plant *' })}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.plantScrollContent}
              >
                {activePlants.map((plant) => {
                  const isSelected = effectivePlantId === plant.id;
                  return (
                    <Pressable
                      key={plant.id}
                      onPress={() => {
                        setSelectedPlantId(plant.id);
                        setGlobalPlantId(plant.id);
                      }}
                      style={[s.plantChip, isSelected && s.plantChipSelected]}
                    >
                      <Building2
                        size={14}
                        color={isSelected ? '#059669' : '#64748B'}
                        strokeWidth={2}
                      />
                      <Text style={[s.plantChipText, isSelected && s.plantChipTextSelected]}>
                        {plant.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </MotionView>
        ) : null}

        {/* 4. Hero Dual-Metric Card with Action CTAs */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.heroCard}>
            {/* Top Metric Split */}
            <View style={s.heroMetricsRow}>
              {/* Stat 1: Total Work Cost */}
              <View style={s.metricTile}>
                <View style={s.metricTileHeader}>
                  <View style={s.metricIconTileGreen}>
                    <Wallet size={16} color="#059669" strokeWidth={2.3} />
                  </View>
                  <Text style={s.metricTileLabel}>
                    {t('labour.todayWork', { defaultValue: 'Total Work Cost' })}
                  </Text>
                </View>
                <Text style={s.metricTileValueGreen}>
                  {formatCurrencyINR(totalAmount, locale)}
                </Text>
                <Text style={s.metricTileHint}>Active shift wages</Text>
              </View>

              <View style={s.metricsVerticalDivider} />

              {/* Stat 2: Total Work Entries */}
              <View style={s.metricTile}>
                <View style={s.metricTileHeader}>
                  <View style={s.metricIconTileBlue}>
                    <HardHat size={16} color="#0284C7" strokeWidth={2.3} />
                  </View>
                  <Text style={s.metricTileLabel}>
                    {t('labour.entries', { defaultValue: 'Work Entries' })}
                  </Text>
                </View>
                <Text style={s.metricTileValueDark}>{entries.length}</Text>
                <Text style={s.metricTileHint}>
                  {uniqueWorkersCount} {uniqueWorkersCount === 1 ? 'worker' : 'workers'}
                </Text>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={s.heroActionsRow}>
              <PressableMotion
                scaleOnPress={0.97}
                style={s.recordWorkBtn}
                onPress={() => router.push('/labour/work')}
                accessibilityRole="button"
                accessibilityLabel="Record work"
              >
                <Plus size={17} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={s.recordWorkBtnText}>
                  {t('labour.recordWork', { defaultValue: 'Record work' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.97}
                style={s.labourDirectoryBtn}
                onPress={() => router.push('/labour')}
                accessibilityRole="button"
                accessibilityLabel="Labour Directory"
              >
                <Users size={16} color="#0B8F52" strokeWidth={2.2} />
                <Text style={s.labourDirectoryBtnText}>
                  {t('labour.title', { defaultValue: 'Labour' })}
                </Text>
              </PressableMotion>
            </View>
          </View>
        </MotionView>

        {/* 5. Filter Pills & Search Bar */}
        <MotionView delay={35} duration={240} translateY={4}>
          <View style={s.filterBarContainer}>
            {/* Filter Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.filterTabsScroll}
            >
              <Pressable
                onPress={() => setActiveTab('ALL')}
                style={[s.filterTabChip, activeTab === 'ALL' && s.filterTabChipActive]}
              >
                <Text
                  style={[
                    s.filterTabChipText,
                    activeTab === 'ALL' && s.filterTabChipTextActive,
                  ]}
                >
                  All
                </Text>
                <View
                  style={[
                    s.filterCountBadge,
                    activeTab === 'ALL' && s.filterCountBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      s.filterCountBadgeText,
                      activeTab === 'ALL' && s.filterCountBadgeTextActive,
                    ]}
                  >
                    {entries.length}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => setActiveTab('ACTIVE')}
                style={[s.filterTabChip, activeTab === 'ACTIVE' && s.filterTabChipActive]}
              >
                <Text
                  style={[
                    s.filterTabChipText,
                    activeTab === 'ACTIVE' && s.filterTabChipTextActive,
                  ]}
                >
                  Active
                </Text>
                <View
                  style={[
                    s.filterCountBadge,
                    activeTab === 'ACTIVE' && s.filterCountBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      s.filterCountBadgeText,
                      activeTab === 'ACTIVE' && s.filterCountBadgeTextActive,
                    ]}
                  >
                    {activeCount}
                  </Text>
                </View>
              </Pressable>

              {reversedCount > 0 ? (
                <Pressable
                  onPress={() => setActiveTab('REVERSED')}
                  style={[s.filterTabChip, activeTab === 'REVERSED' && s.filterTabChipActive]}
                >
                  <Text
                    style={[
                      s.filterTabChipText,
                      activeTab === 'REVERSED' && s.filterTabChipTextActive,
                    ]}
                  >
                    Reversed
                  </Text>
                  <View
                    style={[
                      s.filterCountBadge,
                      activeTab === 'REVERSED' && s.filterCountBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        s.filterCountBadgeText,
                        activeTab === 'REVERSED' && s.filterCountBadgeTextActive,
                      ]}
                    >
                      {reversedCount}
                    </Text>
                  </View>
                </Pressable>
              ) : null}
            </ScrollView>

            {/* Quick Search Input */}
            {entries.length > 2 ? (
              <View style={s.searchRow}>
                <Search size={15} color="#94A3B8" strokeWidth={2} style={s.searchIcon} />
                <TextInput
                  style={s.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search by worker name, work category…"
                  placeholderTextColor="#94A3B8"
                  clearButtonMode="while-editing"
                />
                {searchQuery ? (
                  <Pressable onPress={() => setSearchQuery('')} hitSlop={6}>
                    <X size={15} color="#94A3B8" strokeWidth={2} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </MotionView>

        {/* 6. Section Header */}
        <View style={s.sectionHeaderRow}>
          <Text style={s.sectionTitle}>
            {t('labour.recentWork', { defaultValue: 'Recent work' })}
          </Text>
          {labourQuery.isFetching ? (
            <ActivityIndicator size="small" color="#0B8F52" />
          ) : (
            <View style={s.entryCountPill}>
              <Text style={s.entryCountText}>
                {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'}
              </Text>
            </View>
          )}
        </View>

        {/* 7. Entries List / Loading / Error / Empty States */}
        {labourQuery.isLoading ? (
          <View style={s.loadingContainer}>
            <ActivityIndicator size="large" color="#0B8F52" />
            <Text style={s.loadingText}>
              {t('common.loading', { defaultValue: 'Loading labour records…' })}
            </Text>
          </View>
        ) : labourQuery.isError ? (
          <View style={s.errorCard}>
            <Text style={s.errorText}>
              {t('common.errorLoading', { defaultValue: 'Could not load labour entries.' })}
            </Text>
            <Pressable
              style={s.retryBtn}
              onPress={() => void labourQuery.refetch()}
            >
              <Text style={s.retryBtnText}>
                {t('common.retry', { defaultValue: 'Retry' })}
              </Text>
            </Pressable>
          </View>
        ) : filteredEntries.length === 0 ? (
          <MotionView delay={50} duration={260} translateY={8}>
            <View style={s.emptyCard}>
              <View style={s.emptyIconTile}>
                <HardHat size={32} color="#0B8F52" strokeWidth={2.2} />
              </View>
              <Text style={s.emptyTitle}>
                {searchQuery
                  ? 'No matching labour records'
                  : t('labour.noEntries', { defaultValue: 'No labour work entries yet' })}
              </Text>
              <Text style={s.emptySubtitle}>
                {searchQuery
                  ? 'Try searching with a different worker name or category.'
                  : t('labour.noEntriesDesc', {
                      defaultValue: 'Record daily labour work, wages, and categories for this plant.',
                    })}
              </Text>
              {!searchQuery ? (
                <PressableMotion
                  scaleOnPress={0.97}
                  style={s.emptyCtaButton}
                  onPress={() => router.push('/labour/work')}
                >
                  <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                  <Text style={s.emptyCtaText}>
                    {t('labour.recordWork', { defaultValue: 'Record labour work' })}
                  </Text>
                </PressableMotion>
              ) : null}
            </View>
          </MotionView>
        ) : (
          filteredEntries.map((item: any, idx: number) => {
            const isReversed = item.status === 'REVERSED';
            const categoryName =
              item.labourCategory?.name ?? item.category?.name ?? item.workType ?? 'General Work';
            const rawWorkerName = item.labour?.name ?? 'Labourer';
            const workerName = capitalizeName(rawWorkerName);
            const initials = getInitials(rawWorkerName);
            const amountNum = Number(item.finalAmount) || 0;

            const modeLabel =
              item.entryMode === 'CUSTOM_WORK'
                ? t('labour.customWork', { defaultValue: 'Custom work' })
                : item.workType === 'HALF_DAY'
                ? 'Half day'
                : item.workType === 'QUARTER_DAY'
                ? 'Quarter day'
                : item.workType === 'FULL_DAY'
                ? 'Full day'
                : item.workType
                ? t(`labour.${item.workType.toLowerCase()}`, { defaultValue: item.workType })
                : 'Day-wise';

            return (
              <MotionView
                key={item.id ?? idx}
                delay={40 + idx * 20}
                duration={220}
                translateY={4}
              >
                <View style={[s.entryCard, isReversed && s.entryCardReversed]}>
                  {/* Top Row: Avatar + Name / Category + Amount / Status */}
                  <View style={s.cardTopRow}>
                    <View style={s.workerAvatarTile}>
                      <Text style={s.workerAvatarText}>{initials}</Text>
                    </View>

                    <View style={s.cardTitleCol}>
                      <Text style={s.workerName} numberOfLines={1}>
                        {workerName}
                      </Text>
                      <View style={s.categoryBadge}>
                        <Tag size={10} color="#059669" strokeWidth={2.2} />
                        <Text style={s.categoryBadgeText} numberOfLines={1}>
                          {categoryName}
                        </Text>
                      </View>
                    </View>

                    <View style={s.cardAmountCol}>
                      <Text style={s.amountText}>
                        {formatCurrencyINR(amountNum, locale)}
                      </Text>
                      <View
                        style={[
                          s.statusBadge,
                          isReversed ? s.statusBadgeReversed : s.statusBadgeActive,
                        ]}
                      >
                        <Text
                          style={[
                            s.statusBadgeText,
                            isReversed ? s.statusTextReversed : s.statusTextActive,
                          ]}
                        >
                          {isReversed
                            ? t('common.reversed', { defaultValue: 'Reversed' })
                            : t('common.active', { defaultValue: 'Active' })}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Middle Parameters & Chips Row */}
                  <View style={s.cardFooterRow}>
                    <View style={s.metaChip}>
                      <Calendar size={12} color="#0B8F52" strokeWidth={2.2} />
                      <Text style={s.metaChipDateText}>
                        {item.workDate ? formatDate(item.workDate, locale) : 'Today'}
                      </Text>
                    </View>

                    <View style={s.metaChipMode}>
                      <Clock size={11} color="#64748B" strokeWidth={2.2} />
                      <Text style={s.metaChipModeText}>{modeLabel}</Text>
                    </View>

                    {item.rate ? (
                      <View style={s.metaChipRate}>
                        <Text style={s.metaChipRateText}>Rate: ₹{item.rate}</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Optional Remarks Callout */}
                  {item.remarks ? (
                    <View style={s.remarksBox}>
                      <MessageSquare size={12} color="#0B8F52" strokeWidth={2} style={s.remarksIcon} />
                      <Text style={s.remarksText} numberOfLines={2}>
                        {item.remarks}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </MotionView>
            );
          })
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 96,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 32,
    flexGrow: 1,
  },

  /* Sync / Status Bar */
  syncStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 12,
  },
  syncStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  syncPulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  syncStatusHealthText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  syncBold: {
    fontWeight: '700',
    color: '#0F172A',
  },
  syncCountersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  syncCounterText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  syncDivider: {
    width: 1,
    height: 10,
    backgroundColor: '#E2E8F0',
  },

  /* Plant Switcher */
  plantSection: {
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  plantScrollContent: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  plantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  plantChipSelected: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  plantChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  plantChipTextSelected: {
    color: '#059669',
    fontWeight: '700',
  },

  /* Hero KPI Card */
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  metricTile: {
    flex: 1,
  },
  metricTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  metricIconTileGreen: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricIconTileBlue: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#F0F9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricTileLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  metricTileValueGreen: {
    fontSize: 19,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: -0.3,
  },
  metricTileValueDark: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  metricTileHint: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
    fontWeight: '500',
  },
  metricsVerticalDivider: {
    width: 1,
    height: 48,
    backgroundColor: '#F1F5F9',
    marginHorizontal: 12,
  },
  heroActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  recordWorkBtn: {
    flex: 1.2,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#078A45',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  recordWorkBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  labourDirectoryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  labourDirectoryBtnText: {
    color: '#059669',
    fontSize: 14,
    fontWeight: '700',
  },

  /* Filter Tabs & Search Bar */
  filterBarContainer: {
    marginBottom: 16,
    gap: 10,
  },
  filterTabsScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterTabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  filterTabChipActive: {
    backgroundColor: '#078A45',
    borderColor: '#078A45',
  },
  filterTabChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  filterTabChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  filterCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  filterCountBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  filterCountBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  filterCountBadgeTextActive: {
    color: '#FFFFFF',
  },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 10,
    gap: 8,
  },
  searchIcon: {
    marginLeft: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  entryCountPill: {
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  entryCountText: {
    fontSize: 12,
    color: '#0B8F52',
    fontWeight: '700',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  emptyIconTile: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 12,
  },
  emptyCtaButton: {
    backgroundColor: '#078A45',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },

  /* Loading & Error */
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13.5,
    color: '#64748B',
    fontWeight: '500',
  },
  errorCard: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    color: '#991B1B',
    fontSize: 13.5,
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Work Entry Card */
  entryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 14,
    marginBottom: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  entryCardReversed: {
    opacity: 0.6,
    backgroundColor: '#F8FAFC',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  workerAvatarTile: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#C8EAD9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  workerAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0B8F52',
    letterSpacing: -0.2,
  },
  cardTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  workerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 3,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 0.8,
    borderColor: '#D1FAE5',
  },
  categoryBadgeText: {
    fontSize: 11.5,
    color: '#047857',
    fontWeight: '600',
  },
  cardAmountCol: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  amountText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 3,
    letterSpacing: -0.2,
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  statusBadgeActive: {
    backgroundColor: '#ECFDF5',
  },
  statusBadgeReversed: {
    backgroundColor: '#FEE2E2',
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  statusTextActive: {
    color: '#059669',
  },
  statusTextReversed: {
    color: '#DC2626',
  },

  /* Card Meta Footer */
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
    gap: 6,
    flexWrap: 'wrap',
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaChipDateText: {
    fontSize: 11.5,
    color: '#0B8F52',
    fontWeight: '600',
  },
  metaChipMode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaChipModeText: {
    fontSize: 11.5,
    color: '#475569',
    fontWeight: '600',
  },
  metaChipRate: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  metaChipRateText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },

  remarksBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 2.5,
    borderLeftColor: '#0B8F52',
  },
  remarksIcon: {
    marginTop: 1,
  },
  remarksText: {
    flex: 1,
    fontSize: 11.5,
    color: '#475569',
    fontStyle: 'italic',
    lineHeight: 16,
  },
});
