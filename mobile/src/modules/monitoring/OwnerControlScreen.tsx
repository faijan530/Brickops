import React, { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronRight,
  Factory,
  IndianRupee,
  Info,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDateTime, formatNumber } from '@/core/i18n/formatters';
import { writeActivePlantPreference } from '@/core/plant/plant-preference';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickLoadingSpinner } from '@/design-system/components/BrickLoadingSpinner';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { dashboardApi, type DashboardPeriod } from '@/modules/dashboard/api';
import { authApi } from '@/modules/auth/api';
import { monitoringApi, type MonitoringPlant, type MonitoringStaff, type ProfitabilityConfidence } from './api';
import {
  canUseOwnerControl,
  confidenceLabel,
  healthLabel,
  labourDuplicationWarning,
  profitabilityMethodologyNote,
  resolvePlantHealth,
} from './model';

const PERIODS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: 'TODAY', label: 'Today' },
  { value: 'MTD', label: 'MTD' },
  { value: 'YTD', label: 'YTD' },
];

export function OwnerControlScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthAccessStore((state) => state.user);
  const accessMode = useAuthAccessStore((state) => state.mode);
  const activePlantId = useAppStore((state) => state.activePlantId);
  const setActivePlantId = useAppStore((state) => state.setActivePlantId);
  const isOwner = canUseOwnerControl(user?.role.name);
  const [period, setPeriod] = useState<DashboardPeriod>('MTD');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPlant, setSelectedPlant] = useState<MonitoringPlant | null>(null);
  const [selectedResponsibleId, setSelectedResponsibleId] = useState<string | null>(null);
  const [savingResponsibility, setSavingResponsibility] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const onlineEnabled = isOwner && accessMode === 'OPERATIONAL';
  const params = useMemo(() => ({ period }), [period]);

  const plantsQuery = useQuery({
    queryKey: ['p2c12', 'owner-control', 'plants'],
    queryFn: monitoringApi.plants,
    enabled: onlineEnabled,
  });
  const comparisonQuery = useQuery({
    queryKey: ['p2c12', 'owner-control', 'comparison', period],
    queryFn: () => monitoringApi.plantComparison(params),
    enabled: onlineEnabled,
  });
  const profitabilityQuery = useQuery({
    queryKey: ['p2c12', 'owner-control', 'profitability', period],
    queryFn: () => monitoringApi.profitability(params),
    enabled: onlineEnabled,
  });
  const activityQuery = useQuery({
    queryKey: ['p2c12', 'owner-control', 'activity'],
    queryFn: () => monitoringApi.activity({ page: 1, pageSize: 50 }),
    enabled: onlineEnabled,
  });
  const actionsQuery = useQuery({
    queryKey: ['p2c12', 'owner-control', 'actions', period],
    queryFn: () => dashboardApi.actionItems(params),
    enabled: onlineEnabled,
  });
  const staffQuery = useQuery({
    queryKey: ['p2c12', 'owner-control', 'staff'],
    queryFn: monitoringApi.activeStaff,
    enabled: onlineEnabled && selectedPlant !== null,
  });

  const handleRefresh = useCallback(async () => {
    if (!onlineEnabled) return;
    setRefreshing(true);
    try {
      await Promise.allSettled([
        plantsQuery.refetch(),
        comparisonQuery.refetch(),
        profitabilityQuery.refetch(),
        activityQuery.refetch(),
        actionsQuery.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [onlineEnabled, plantsQuery, comparisonQuery, profitabilityQuery, activityQuery, actionsQuery]);

  const openAssignment = (plant: MonitoringPlant) => {
    setFeedback(null);
    setSelectedPlant(plant);
    setSelectedResponsibleId(plant.responsibleUser?.id ?? null);
  };

  const saveResponsibility = async () => {
    if (!selectedPlant || savingResponsibility) return;
    setSavingResponsibility(true);
    setFeedback(null);
    try {
      await monitoringApi.updateResponsible(selectedPlant.id, selectedResponsibleId);
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['p2c12'] }),
        qc.invalidateQueries({ queryKey: ['management'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      setSelectedPlant(null);
      setFeedback('Responsibility updated. Existing plant access was not removed from the previous person.');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Could not update plant responsibility.');
    } finally {
      setSavingResponsibility(false);
    }
  };

  const chooseActivePlant = async (plant: MonitoringPlant) => {
    setFeedback(null);
    try {
      const selected = await authApi.setActivePlant(plant.id);
      await writeActivePlantPreference(selected.activePlantId);
      setActivePlantId(selected.activePlantId);
      await qc.invalidateQueries();
      setFeedback(`${plant.name} is now the active mobile plant. New mobile entries will use this plant.`);
    } catch {
      setFeedback('Could not change the active mobile plant.');
    }
  };

  if (!isOwner) {
    return (
      <Screen style={styles.safe} contentStyle={styles.content}>
        <BrickScreenHeader
          title="Owner Control"
          subtitle="Multi-plant monitoring is restricted to the account Owner."
          showBack={false}
          delay={0}
        />
        <View style={styles.body}>
          <View style={styles.restrictedCard}>
            <ShieldCheck size={26} color="#64748B" />
            <Text style={styles.restrictedTitle}>Owner access required</Text>
            <Text style={styles.restrictedText}>Your normal plant-scoped mobile workflows remain unchanged.</Text>
          </View>
        </View>
      </Screen>
    );
  }

  if (accessMode !== 'OPERATIONAL') {
    return (
      <Screen style={styles.safe} contentStyle={styles.content}>
        <BrickScreenHeader title="Owner Control" subtitle="Connect to BrickOps to refresh cross-plant financial data." showBack={false} delay={0} />
        <View style={styles.body}>
          <View style={styles.infoCard}>
            <Info size={20} color="#92400E" />
            <Text style={styles.infoText}>Owner Control is online-only so stale offline data is never presented as current cross-plant financial performance.</Text>
          </View>
        </View>
      </Screen>
    );
  }

  const plants = plantsQuery.data ?? [];
  const comparison = comparisonQuery.data?.rows ?? [];
  const profitability = profitabilityQuery.data;
  const alerts = actionsQuery.data?.alerts ?? [];
  const activities = activityQuery.data?.rows ?? [];
  const summary = profitability?.summary;
  const loading = !summary && (profitabilityQuery.isLoading || comparisonQuery.isLoading || plantsQuery.isLoading);

  return (
    <Screen
      style={styles.safe}
      contentStyle={styles.content}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    >
      <BrickScreenHeader
        title={t('monitoring.ownerControl', { defaultValue: 'Owner Control' })}
        subtitle={t('monitoring.ownerControlSubtitle', {
          defaultValue: 'All plants, responsibility, activity and operating performance in one place.',
        })}
        showBack={false}
        delay={0}
      />

      <View style={styles.body}>
        <MotionView delay={20} duration={220} translateY={6}>
          <View style={styles.scopeCard}>
            <View style={styles.scopeHeader}>
              <View>
                <Text style={styles.eyebrow}>ALL PLANTS</Text>
                <Text style={styles.scopeTitle}>{plants.length} plant{plants.length === 1 ? '' : 's'} under your account</Text>
              </View>
              <View style={styles.ownerBadge}><ShieldCheck size={13} color="#047857" /><Text style={styles.ownerBadgeText}>Owner</Text></View>
            </View>
            <View style={styles.periodRow}>
              {PERIODS.map((item) => (
                <PressableMotion
                  key={item.value}
                  onPress={() => setPeriod(item.value)}
                  scaleOnPress={0.98}
                  style={[styles.periodButton, period === item.value && styles.periodButtonActive]}
                >
                  <Text style={[styles.periodText, period === item.value && styles.periodTextActive]}>{item.label}</Text>
                </PressableMotion>
              ))}
            </View>
            {profitability ? <Text style={styles.dateNote}>{profitability.metadata.dateFrom} to {profitability.metadata.dateTo} · {profitability.metadata.timezone}</Text> : null}
          </View>
        </MotionView>

        {feedback ? <View style={styles.feedback}><CheckCircle2 size={16} color="#047857" /><Text style={styles.feedbackText}>{feedback}</Text></View> : null}

        {loading ? (
          <View style={styles.loadingCard}><BrickLoadingSpinner /><Text style={styles.loadingText}>Loading all-plant control data…</Text></View>
        ) : null}

        {profitabilityQuery.isError ? (
          <View style={styles.errorCard}><AlertTriangle size={18} color="#BE123C" /><Text style={styles.errorText}>Profitability could not be loaded. Plant operations are not affected.</Text></View>
        ) : null}

        {summary ? (
          <>
            <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Business performance</Text><ConfidencePill value={summary.confidence} /></View>
            <View style={styles.kpiGrid}>
              <MetricCard label="Net sales" value={formatCurrencyINR(summary.netSalesRevenue)} icon={<ShoppingCart size={18} color="#047857" />} />
              <MetricCard label="Est. op. profit" value={formatCurrencyINR(summary.estimatedOperatingProfit)} note={summary.operatingMarginPct === null ? '— margin' : `${summary.operatingMarginPct.toFixed(1)}% margin`} icon={<IndianRupee size={18} color={summary.estimatedOperatingProfit >= 0 ? '#047857' : '#BE123C'} />} danger={summary.estimatedOperatingProfit < 0} />
              <MetricCard label="Collections" value={formatCurrencyINR(summary.collections)} icon={<IndianRupee size={18} color="#0369A1" />} />
              <MetricCard label="Purchase spend" value={formatCurrencyINR(summary.purchaseSpend)} note="Inventory spend · not COGS" icon={<Boxes size={18} color="#D97706" />} />
              <MetricCard label="Expenses" value={formatCurrencyINR(summary.operatingExpenses)} icon={<Receipt size={18} color="#7C3AED" />} />
              <MetricCard label="Production" value={`${formatNumber(summary.productionQuantity, undefined, 0)} pcs`} icon={<Factory size={18} color="#0F766E" />} />
            </View>

            <View style={styles.methodCard}>
              <View style={styles.methodHeader}><Info size={18} color="#0369A1" /><Text style={styles.methodTitle}>How profit is estimated</Text></View>
              <Text style={styles.methodText}>{profitabilityMethodologyNote()}</Text>
              <Text style={styles.methodWarning}>{labourDuplicationWarning()}</Text>
              <Text style={styles.coverageText}>Brick cost coverage: {summary.brickCostCoveragePct.toFixed(1)}%</Text>
            </View>
          </>
        ) : null}

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Plant control</Text><Text style={styles.sectionMeta}>{plants.length} plants</Text></View>
        <View style={styles.plantList}>
          {plants.map((plant) => {
            const compare = comparison.find((row) => row.plant.id === plant.id);
            const profit = profitability?.plants.find((row) => row.plant.id === plant.id);
            const plantAlerts = alerts.filter((row) => row.plant?.id === plant.id);
            const criticalAlertCount = plantAlerts.filter((row) => row.severity === 'CRITICAL').length;
            const lastActivity = activities.find((row) => row.plant?.id === plant.id);
            const health = resolvePlantHealth({
              status: plant.status,
              alertCount: plantAlerts.length,
              criticalAlertCount,
              hasResponsible: Boolean(plant.responsibleUser),
            });
            return (
              <MotionView key={plant.id} duration={220} translateY={4}>
                <View style={styles.plantCard}>
                  <View style={styles.plantHeader}>
                    <View style={styles.plantTitleCol}>
                      <Text style={styles.plantName} numberOfLines={1}>{plant.name}</Text>
                      <Text style={[styles.healthText, health === 'CRITICAL' && styles.dangerText, health === 'HEALTHY' && styles.successText]}>{healthLabel(health)}</Text>
                    </View>
                    <View style={styles.alertBadge}><Text style={styles.alertBadgeText}>{plantAlerts.length} alert{plantAlerts.length === 1 ? '' : 's'}</Text></View>
                  </View>

                  <View style={styles.responsibleBox}>
                    <UserRound size={17} color="#475569" />
                    <View style={styles.responsibleTextCol}>
                      <Text style={styles.smallLabel}>PRIMARY RESPONSIBLE</Text>
                      <Text style={plant.responsibleUser ? styles.responsibleName : styles.unassignedText}>{plant.responsibleUser?.fullName ?? 'Not assigned'}</Text>
                      {plant.responsibleUser ? <Text style={styles.responsibleRole}>{plant.responsibleUser.role.name}</Text> : null}
                    </View>
                    <PressableMotion onPress={() => openAssignment(plant)} scaleOnPress={0.97} style={styles.smallAction}>
                      <Text style={styles.smallActionText}>{plant.responsibleUser ? 'Change' : 'Assign'}</Text>
                    </PressableMotion>
                  </View>

                  <View style={styles.metrics2x2}>
                    <MiniMetric label="Production" value={`${formatNumber(compare?.operational?.productionQuantity ?? 0, undefined, 0)} pcs`} />
                    <MiniMetric label="Finished stock" value={`${formatNumber(compare?.operational?.finishedAvailable ?? 0, undefined, 0)} pcs`} />
                    <MiniMetric label="Net sales" value={formatCurrencyINR(profit?.netSalesRevenue ?? 0)} />
                    <MiniMetric label="Expenses" value={formatCurrencyINR(profit?.operatingExpenses ?? compare?.financial?.expenseAmount ?? 0)} />
                  </View>

                  {profit ? (
                    <View style={styles.profitRow}>
                      <View><Text style={styles.smallLabel}>EST. OPERATING PROFIT</Text><Text style={[styles.profitValue, profit.estimatedOperatingProfit < 0 && styles.dangerText]}>{formatCurrencyINR(profit.estimatedOperatingProfit)}</Text></View>
                      <View style={styles.profitRight}><ConfidencePill value={profit.confidence} /><Text style={styles.coverageSmall}>{profit.brickCostCoveragePct.toFixed(0)}% cost coverage</Text></View>
                    </View>
                  ) : null}

                  <View style={styles.activityLine}>
                    <Activity size={15} color="#64748B" />
                    <Text style={styles.activityText} numberOfLines={1}>{lastActivity ? `${lastActivity.actor?.name ?? 'System'} · ${lastActivity.title} · ${relativeTime(lastActivity.occurredAt)}` : 'No recent business activity'}</Text>
                  </View>

                  <View style={styles.buttonRow}>
                    <PressableMotion onPress={() => void chooseActivePlant(plant)} scaleOnPress={0.98} style={[styles.outlineButton, activePlantId === plant.id && styles.activePlantButton]}>
                      <Text style={[styles.outlineButtonText, activePlantId === plant.id && styles.activePlantButtonText]}>{activePlantId === plant.id ? 'Active mobile plant' : 'Set active plant'}</Text>
                    </PressableMotion>
                  </View>
                </View>
              </MotionView>
            );
          })}
          {!plantsQuery.isLoading && plants.length === 0 ? <View style={styles.emptyCard}><Factory size={24} color="#64748B" /><Text style={styles.emptyTitle}>No active plants available</Text></View> : null}
        </View>

        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent activity</Text><Text style={styles.sectionMeta}>{activityQuery.data?.total ?? 0} recorded</Text></View>
        <View style={styles.activityCard}>
          {activities.slice(0, 10).map((row, index) => (
            <View key={row.id} style={[styles.activityItem, index > 0 && styles.activityItemBorder]}>
              <View style={styles.activityDot} />
              <View style={styles.activityItemText}>
                <Text style={styles.activityItemTitle}>{row.title}{row.detail ? ` · ${row.detail}` : ''}</Text>
                <Text style={styles.activityItemMeta}>{row.actor?.name ?? 'System'} · {row.plant?.name ?? 'Tenant'} · {relativeTime(row.occurredAt)}</Text>
              </View>
              <ChevronRight size={15} color="#CBD5E1" />
            </View>
          ))}
          {!activityQuery.isLoading && activities.length === 0 ? <Text style={styles.activityEmpty}>Meaningful business activity will appear here.</Text> : null}
        </View>
      </View>

      <ResponsibilityModal
        visible={selectedPlant !== null}
        plant={selectedPlant}
        staff={staffQuery.data?.rows ?? []}
        selectedId={selectedResponsibleId}
        onSelect={setSelectedResponsibleId}
        onClose={() => setSelectedPlant(null)}
        onSave={() => void saveResponsibility()}
        saving={savingResponsibility}
        loadingStaff={staffQuery.isLoading}
      />
    </Screen>
  );
}

function ResponsibilityModal(props: {
  visible: boolean;
  plant: MonitoringPlant | null;
  staff: MonitoringStaff[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  loadingStaff: boolean;
}) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={props.onClose} />
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <View><Text style={styles.modalTitle}>Responsible person</Text><Text style={styles.modalSubtitle}>{props.plant?.name ?? ''}</Text></View>
            <Pressable onPress={props.onClose} accessibilityRole="button" accessibilityLabel="Close"><X size={22} color="#475569" /></Pressable>
          </View>
          <Text style={styles.modalHelp}>Selecting a person automatically ensures plant access. The previous person&apos;s access is not removed.</Text>
          <ScrollView
            style={styles.staffList}
            contentContainerStyle={styles.staffListContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <StaffOption name="Not assigned" role="Clear current responsibility" selected={props.selectedId === null} onPress={() => props.onSelect(null)} />
            {props.loadingStaff ? <View style={styles.staffLoading}><BrickLoadingSpinner size="sm" /><Text style={styles.loadingText}>Loading staff…</Text></View> : null}
            {props.staff.map((person) => (
              <StaffOption key={person.id} name={person.fullName} role={person.role.name} selected={props.selectedId === person.id} onPress={() => props.onSelect(person.id)} />
            ))}
          </ScrollView>
          <View style={styles.modalActions}>
            <PressableMotion onPress={props.onClose} style={styles.cancelButton}><Text style={styles.cancelButtonText}>Cancel</Text></PressableMotion>
            <PressableMotion onPress={props.onSave} disabled={props.saving || props.loadingStaff} style={styles.saveButton}>
              {props.saving ? <BrickLoadingSpinner size="sm" color="#FFFFFF" /> : <Text style={styles.saveButtonText}>Confirm</Text>}
            </PressableMotion>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function StaffOption({ name, role, selected, onPress }: { name: string; role: string; selected: boolean; onPress: () => void }) {
  return (
    <PressableMotion onPress={onPress} scaleOnPress={0.99} style={[styles.staffOption, selected && styles.staffOptionSelected]}>
      <View style={styles.staffAvatar}><UsersRound size={17} color={selected ? '#047857' : '#64748B'} /></View>
      <View style={styles.staffText}><Text style={styles.staffName}>{name}</Text><Text style={styles.staffRole}>{role}</Text></View>
      {selected ? <CheckCircle2 size={20} color="#047857" /> : <View style={styles.radio} />}
    </PressableMotion>
  );
}

function MetricCard({ label, value, note, icon, danger = false }: { label: string; value: string; note?: string; icon: React.ReactNode; danger?: boolean }) {
  return <View style={styles.kpiCard}><View style={styles.kpiIcon}>{icon}</View><Text style={styles.kpiLabel}>{label}</Text><Text style={[styles.kpiValue, danger && styles.dangerText]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>{note ? <Text style={styles.kpiNote}>{note}</Text> : null}</View>;
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return <View style={styles.miniMetric}><Text style={styles.miniLabel}>{label}</Text><Text style={styles.miniValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text></View>;
}

function ConfidencePill({ value }: { value: ProfitabilityConfidence }) {
  const tone = value === 'HIGH' ? styles.confHigh : value === 'PARTIAL' ? styles.confPartial : styles.confLow;
  const textTone = value === 'HIGH' ? styles.confHighText : value === 'PARTIAL' ? styles.confPartialText : styles.confLowText;
  return <View style={[styles.confPill, tone]}><Text style={[styles.confText, textTone]}>{confidenceLabel(value)}</Text></View>;
}

function relativeTime(value: string) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return formatDateTime(value);
  const minutes = Math.floor((Date.now() - time) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return formatDateTime(value);
}

const styles = StyleSheet.create({
  safe: { backgroundColor: '#C8EAD9' },
  content: { padding: 0, backgroundColor: '#F8FAFC', paddingBottom: 110 },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30, gap: 14 },
  restrictedCard: { marginTop: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 20, padding: 24, alignItems: 'center', gap: 8 },
  restrictedTitle: { color: '#0F172A', fontSize: 18, fontWeight: '800' },
  restrictedText: { color: '#64748B', fontSize: 13, textAlign: 'center' },
  scopeCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 20, padding: 16, gap: 12 },
  scopeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  eyebrow: { color: '#64748B', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  scopeTitle: { color: '#0F172A', fontSize: 17, fontWeight: '800', marginTop: 3 },
  ownerBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ECFDF5', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999 },
  ownerBadgeText: { color: '#047857', fontSize: 11, fontWeight: '800' },
  periodRow: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 14, padding: 3, gap: 3 },
  periodButton: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 11 },
  periodButtonActive: { backgroundColor: '#0D8A58' },
  periodText: { color: '#475569', fontSize: 12, fontWeight: '700' },
  periodTextActive: { color: '#FFFFFF' },
  dateNote: { color: '#64748B', fontSize: 11 },
  feedback: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderColor: '#A7F3D0', backgroundColor: '#ECFDF5', padding: 12, borderRadius: 14 },
  feedbackText: { flex: 1, color: '#065F46', fontSize: 12, lineHeight: 18, fontWeight: '600' },
  loadingCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, borderWidth: 1, borderColor: '#E2E8F0' },
  loadingText: { color: '#64748B', fontSize: 12 },
  errorCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FFF1F2', borderColor: '#FECDD3', borderWidth: 1, borderRadius: 14, padding: 12 },
  errorText: { flex: 1, color: '#9F1239', fontSize: 12 },
  infoCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 16, padding: 16 },
  infoText: { flex: 1, color: '#78350F', fontSize: 13, lineHeight: 19 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionTitle: { color: '#0F172A', fontSize: 17, fontWeight: '800' },
  sectionMeta: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  kpiCard: { width: '48.5%', minHeight: 126, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', padding: 13 },
  kpiIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  kpiLabel: { color: '#64748B', fontSize: 11, fontWeight: '700', marginTop: 8 },
  kpiValue: { color: '#0F172A', fontSize: 18, fontWeight: '800', marginTop: 3 },
  kpiNote: { color: '#64748B', fontSize: 10, marginTop: 3 },
  methodCard: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 18, padding: 14 },
  methodHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  methodTitle: { color: '#0F172A', fontSize: 13, fontWeight: '800' },
  methodText: { color: '#334155', fontSize: 11.5, lineHeight: 18, marginTop: 8 },
  methodWarning: { color: '#92400E', fontSize: 11, lineHeight: 17, fontWeight: '700', marginTop: 8 },
  coverageText: { color: '#0369A1', fontSize: 11, fontWeight: '800', marginTop: 8 },
  plantList: { gap: 12 },
  plantCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', padding: 15 },
  plantHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  plantTitleCol: { flex: 1 },
  plantName: { color: '#0F172A', fontSize: 16, fontWeight: '800' },
  healthText: { color: '#B45309', fontSize: 11, fontWeight: '800', marginTop: 2 },
  successText: { color: '#047857' },
  dangerText: { color: '#BE123C' },
  alertBadge: { backgroundColor: '#F8FAFC', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999 },
  alertBadgeText: { color: '#64748B', fontSize: 10, fontWeight: '800' },
  responsibleBox: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12, backgroundColor: '#F8FAFC', borderRadius: 14, padding: 11 },
  responsibleTextCol: { flex: 1 },
  smallLabel: { color: '#94A3B8', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  responsibleName: { color: '#0F172A', fontSize: 13, fontWeight: '800', marginTop: 2 },
  responsibleRole: { color: '#64748B', fontSize: 10, marginTop: 1 },
  unassignedText: { color: '#B45309', fontSize: 13, fontWeight: '800', marginTop: 2 },
  smallAction: { paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10 },
  smallActionText: { color: '#334155', fontSize: 10, fontWeight: '800' },
  metrics2x2: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, marginTop: 12 },
  miniMetric: { width: '48.5%', backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10 },
  miniLabel: { color: '#64748B', fontSize: 9.5, fontWeight: '700' },
  miniValue: { color: '#0F172A', fontSize: 13, fontWeight: '800', marginTop: 3 },
  profitRow: { marginTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 11, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  profitValue: { color: '#047857', fontSize: 17, fontWeight: '900', marginTop: 2 },
  profitRight: { alignItems: 'flex-end', gap: 4 },
  coverageSmall: { color: '#64748B', fontSize: 9.5 },
  activityLine: { marginTop: 11, flexDirection: 'row', alignItems: 'center', gap: 6 },
  activityText: { flex: 1, color: '#64748B', fontSize: 10.5 },
  buttonRow: { marginTop: 12 },
  outlineButton: { minHeight: 40, borderRadius: 12, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  outlineButtonText: { color: '#334155', fontSize: 11, fontWeight: '800' },
  activePlantButton: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  activePlantButtonText: { color: '#047857' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  emptyTitle: { color: '#64748B', fontSize: 13, fontWeight: '700' },
  activityCard: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 13 },
  activityItem: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 12 },
  activityItemBorder: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  activityDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0D8A58' },
  activityItemText: { flex: 1 },
  activityItemTitle: { color: '#0F172A', fontSize: 12, fontWeight: '700' },
  activityItemMeta: { color: '#64748B', fontSize: 10, marginTop: 2 },
  activityEmpty: { color: '#64748B', fontSize: 12, paddingVertical: 18, textAlign: 'center' },
  confPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  confText: { fontSize: 9, fontWeight: '800' },
  confHigh: { backgroundColor: '#ECFDF5' },
  confHighText: { color: '#047857' },
  confPartial: { backgroundColor: '#FFFBEB' },
  confPartialText: { color: '#B45309' },
  confLow: { backgroundColor: '#FFF1F2' },
  confLowText: { color: '#BE123C' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.42)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 28, maxHeight: '82%' },
  modalHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  modalTitle: { color: '#0F172A', fontSize: 18, fontWeight: '800' },
  modalSubtitle: { color: '#64748B', fontSize: 12, marginTop: 2 },
  modalHelp: { marginTop: 12, color: '#475569', fontSize: 11, lineHeight: 17, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10 },
  staffList: { marginTop: 12, flexShrink: 1 },
  staffListContent: { gap: 7, paddingBottom: 2 },
  staffOption: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 8 },
  staffOptionSelected: { borderColor: '#A7F3D0', backgroundColor: '#ECFDF5' },
  staffAvatar: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' },
  staffText: { flex: 1 },
  staffName: { color: '#0F172A', fontSize: 12.5, fontWeight: '800' },
  staffRole: { color: '#64748B', fontSize: 10.5, marginTop: 1 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#CBD5E1' },
  staffLoading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 10 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 13 },
  cancelButtonText: { color: '#334155', fontSize: 13, fontWeight: '800' },
  saveButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0D8A58', borderRadius: 13 },
  saveButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
