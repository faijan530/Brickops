import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconHardHat,
  IconIndianRupee,
  IconLabourWorkerOutline,
  IconTrendLine,
  IconWallet,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { labourApi } from './api';

export function LabourReportsScreen() {
  const { t } = useTranslation();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const [refreshing, setRefreshing] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ['labour', 'overview', plantId],
    queryFn: () => labourApi.overview(plantId ?? undefined),
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour', 'overview', plantId] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);
    } catch {
      // Graceful offline behavior
    } finally {
      setRefreshing(false);
    }
  }, [qc, plantId]);

  const overview = overviewQuery.data;

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('labour.reports', { defaultValue: 'Labour Reports' })}
          subtitle="Workforce analytics & wage liability breakdown"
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
          {/* 2. Total Outstanding Due Hero Card */}
          <MotionView delay={20} duration={240} translateY={4}>
            <View style={styles.heroCard}>
              <View style={styles.heroHeaderRow}>
                <View style={styles.heroBadgeRow}>
                  <IconWallet size={16} color="#DC2626" />
                  <Text style={styles.heroLabel}>
                    {t('labour.totalOutstanding', { defaultValue: 'Total Outstanding Liability' })}
                  </Text>
                </View>
              </View>

              <Text style={styles.heroAmount}>
                {formatCurrencyINR(overview?.totalOutstanding ?? 0, locale)}
              </Text>

              <Text style={styles.heroSubtext}>
                Net unpaid wage liability owed across all active plant labourers.
              </Text>
            </View>
          </MotionView>

          {/* 3. 2x2 KPI Grid */}
          <MotionView delay={40} duration={240} translateY={4}>
            <View style={styles.kpiGrid}>
              {/* Active Labour */}
              <View style={styles.kpiCard}>
                <View style={styles.kpiIconBoxMint}>
                  <IconLabourWorkerOutline size={20} color="#0D8A58" />
                </View>
                <Text style={styles.kpiLabel}>
                  {t('labour.activeLabour', { defaultValue: 'Active Labour' })}
                </Text>
                <Text style={styles.kpiValue}>{overview?.activeLabourCount ?? 0}</Text>
              </View>

              {/* Workers Today */}
              <View style={styles.kpiCard}>
                <View style={styles.kpiIconBoxBlue}>
                  <IconHardHat size={20} color="#2563EB" />
                </View>
                <Text style={styles.kpiLabel}>Worked Today</Text>
                <Text style={styles.kpiValue}>{overview?.todayWorkedCount ?? 0}</Text>
              </View>

              {/* Today's Work Cost */}
              <View style={styles.kpiCard}>
                <View style={styles.kpiIconBoxOrange}>
                  <IconTrendLine size={20} color="#EA580C" />
                </View>
                <Text style={styles.kpiLabel}>
                  {t('labour.todayWork', { defaultValue: 'Today Work Cost' })}
                </Text>
                <Text style={styles.kpiValue}>
                  {formatCurrencyINR(overview?.todayWorkAmount ?? 0, locale)}
                </Text>
              </View>

              {/* Today's Payments Disbursed */}
              <View style={styles.kpiCard}>
                <View style={styles.kpiIconBoxTeal}>
                  <IconIndianRupee size={20} color="#0D9488" />
                </View>
                <Text style={styles.kpiLabel}>Today Payments</Text>
                <Text style={styles.kpiValue}>
                  {formatCurrencyINR(overview?.todayPaymentsAmount ?? 0, locale)}
                </Text>
              </View>
            </View>
          </MotionView>

          {/* 4. Quick Nav Actions */}
          <MotionView delay={60} duration={240} translateY={4}>
            <View style={styles.actionsCard}>
              <Text style={styles.actionsHeading}>Labour Quick Actions</Text>

              <PressableMotion
                scaleOnPress={0.97}
                onPress={() => router.push('/labour/payments')}
                style={styles.navRow}
              >
                <View style={styles.navIconBox}>
                  <IconIndianRupee size={18} color="#0D8A58" />
                </View>
                <View style={styles.navTextCol}>
                  <Text style={styles.navTitle}>Record Labour Payment</Text>
                  <Text style={styles.navSubtitle}>Pay daily wages, advances or settlements</Text>
                </View>
              </PressableMotion>

              <View style={styles.navDivider} />

              <PressableMotion
                scaleOnPress={0.97}
                onPress={() => router.push('/labour/work')}
                style={styles.navRow}
              >
                <View style={styles.navIconBox}>
                  <IconHardHat size={18} color="#2563EB" />
                </View>
                <View style={styles.navTextCol}>
                  <Text style={styles.navTitle}>Record Labour Work</Text>
                  <Text style={styles.navSubtitle}>Log daily attendance and custom contract work</Text>
                </View>
              </PressableMotion>
            </View>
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
    marginBottom: 4,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.2,
  },
  heroAmount: {
    fontSize: 28,
    fontWeight: '900',
    color: '#DC2626',
    letterSpacing: -0.6,
    marginVertical: 4,
  },
  heroSubtext: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  kpiIconBoxMint: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconBoxBlue: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconBoxOrange: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FFF4EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiIconBoxTeal: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E6FAF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },

  actionsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  actionsHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  navIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTextCol: {
    flex: 1,
  },
  navTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  navSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  navDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },

  bottomSpacer: {
    height: 20,
  },
});
