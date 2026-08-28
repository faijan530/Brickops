import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  HardHat,
  MessageSquare,
  Plus,
  Users,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate } from '@/core/i18n';
import { productionApi } from './api';

export function LabourHistoryScreen() {
  const { t } = useTranslation();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const labourQuery = useQuery({
    queryKey: ['production', 'labour', activePlantId],
    queryFn: () => productionApi.labour(activePlantId ?? undefined),
  });

  const entries = useMemo(() => {
    const data = labourQuery.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray((data as any).items)) return (data as any).items;
    return [];
  }, [labourQuery.data]);

  const totalAmount = useMemo(() => {
    return entries.reduce((acc: number, curr: any) => acc + (Number(curr.finalAmount) || 0), 0);
  }, [entries]);

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Reusable Mint Screen Header */}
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
        {/* 2. Top Summary & Actions Card */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.summaryCard}>
            <View style={s.summaryRow}>
              <View style={s.summaryStatCol}>
                <Text style={s.summaryStatLabel}>
                  {t('labour.todayWork', { defaultValue: 'Total work' })}
                </Text>
                <Text style={s.summaryStatValue}>
                  {formatCurrencyINR(totalAmount, locale)}
                </Text>
              </View>

              <View style={s.summaryDivider} />

              <View style={s.summaryStatCol}>
                <Text style={s.summaryStatLabel}>
                  {t('labour.entries', { defaultValue: 'Work entries' })}
                </Text>
                <Text style={s.summaryStatValue}>{entries.length}</Text>
              </View>
            </View>

            <View style={s.actionsRow}>
              <PressableMotion
                scaleOnPress={0.97}
                style={s.recordWorkButton}
                onPress={() => router.push('/labour/work')}
                accessibilityRole="button"
                accessibilityLabel="Record work"
              >
                <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
                <Text style={s.recordWorkButtonText}>
                  {t('labour.recordWork', { defaultValue: 'Record work' })}
                </Text>
              </PressableMotion>

              <PressableMotion
                scaleOnPress={0.97}
                style={s.viewLabourersButton}
                onPress={() => router.push('/labour')}
                accessibilityRole="button"
                accessibilityLabel="View labourers"
              >
                <Users size={16} color="#0B8F52" strokeWidth={2.2} />
                <Text style={s.viewLabourersButtonText}>
                  {t('labour.title', { defaultValue: 'Labour list' })}
                </Text>
              </PressableMotion>
            </View>
          </View>
        </MotionView>

        {/* 3. Section Title */}
        <View style={s.sectionHeaderRow}>
          <Text style={s.sectionTitle}>
            {t('labour.recentWork', { defaultValue: 'Recent work entries' })}
          </Text>
          {labourQuery.isFetching ? (
            <ActivityIndicator size="small" color="#0B8F52" />
          ) : (
            <Text style={s.countText}>
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
            </Text>
          )}
        </View>

        {/* 4. Loading / Error / Empty / List State */}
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
        ) : entries.length === 0 ? (
          <MotionView delay={50} duration={260} translateY={8}>
            <View style={s.emptyCard}>
              <View style={s.emptyIconTile}>
                <HardHat size={36} color="#0B8F52" strokeWidth={2.2} />
              </View>
              <Text style={s.emptyTitle}>
                {t('labour.noEntries', { defaultValue: 'No labour work entries yet' })}
              </Text>
              <Text style={s.emptySubtitle}>
                {t('labour.noEntriesDesc', {
                  defaultValue: 'Record daily labour work, wages, and categories for this plant.',
                })}
              </Text>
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
            </View>
          </MotionView>
        ) : (
          entries.map((item: any, idx: number) => {
            const isReversed = item.status === 'REVERSED';
            const categoryName =
              item.labourCategory?.name ?? item.category?.name ?? item.workType ?? 'General';
            const workerName = item.labour?.name ?? 'Labourer';
            const amountNum = Number(item.finalAmount) || 0;
            const modeLabel =
              item.entryMode === 'CUSTOM_WORK'
                ? t('labour.customWork', { defaultValue: 'Custom' })
                : item.workType
                ? t(`labour.${item.workType.toLowerCase()}`, { defaultValue: item.workType })
                : 'Day-wise';

            return (
              <MotionView
                key={item.id ?? idx}
                delay={50 + idx * 25}
                duration={240}
                translateY={6}
              >
                <View style={[s.entryCard, isReversed && s.entryCardReversed]}>
                  {/* Top Row: Icon + Name/Meta + Amount */}
                  <View style={s.cardTopRow}>
                    <View style={s.cardIconTile}>
                      <HardHat size={24} color="#0B8F52" strokeWidth={2.2} />
                    </View>

                    <View style={s.cardTitleCol}>
                      <Text style={s.workerName} numberOfLines={1}>
                        {workerName}
                      </Text>
                      <View style={s.categoryBadge}>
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

                  {/* Details / Footer Row */}
                  <View style={s.cardFooterRow}>
                    <View style={s.footerItem}>
                      <Calendar size={13} color="#0B8F52" strokeWidth={2} />
                      <Text style={s.footerText}>
                        {item.workDate ? formatDate(item.workDate, locale) : 'Today'}
                      </Text>
                    </View>

                    <View style={s.footerDividerDot} />

                    <Text style={s.footerText}>{modeLabel}</Text>

                    {item.rate ? (
                      <>
                        <View style={s.footerDividerDot} />
                        <Text style={s.footerText}>Rate: ₹{item.rate}</Text>
                      </>
                    ) : null}
                  </View>

                  {item.remarks ? (
                    <View style={s.remarksRow}>
                      <MessageSquare size={12} color="#64748B" strokeWidth={2} style={s.remarksIcon} />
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
    backgroundColor: '#FFFFFF',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 88,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },

  /* Summary Card */
  summaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  summaryStatCol: {
    alignItems: 'center',
    flex: 1,
  },
  summaryStatLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  summaryStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  summaryDivider: {
    width: 1,
    height: 36,
    backgroundColor: '#E2E8F0',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  recordWorkButton: {
    flex: 1.2,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#078A45',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  recordWorkButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  viewLabourersButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#EBF8F2',
    borderWidth: 1,
    borderColor: '#C8EAD9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  viewLabourersButtonText: {
    color: '#0B8F52',
    fontSize: 14,
    fontWeight: '700',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  countText: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '600',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 22,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  emptyIconTile: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  emptyCtaButton: {
    backgroundColor: '#078A45',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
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
    fontSize: 14,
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
    fontSize: 14,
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
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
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
  cardIconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  workerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  cardAmountCol: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  amountText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeActive: {
    backgroundColor: '#E6F7EE',
  },
  statusBadgeReversed: {
    backgroundColor: '#FEE2E2',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextActive: {
    color: '#0B8F52',
  },
  statusTextReversed: {
    color: '#DC2626',
  },

  /* Card Footer */
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  footerDividerDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
  },
  remarksRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginTop: 8,
  },
  remarksIcon: {
    marginTop: 2,
  },
  remarksText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
  },
});
