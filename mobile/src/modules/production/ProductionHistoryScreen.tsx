import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertTriangle, RotateCcw, SlidersHorizontal, Wrench, X } from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { ProductionHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { formatDate, formatNumber } from '@/core/i18n';
import { productionApi, type Production } from './api';

export function ProductionHistoryScreen() {
  const plantId = useAppStore((state) => state.activePlantId);
  const locale = useAppStore((state) => state.locale) ?? 'en-IN';
  const user = useAuthAccessStore((state) => state.user);
  const access = useAuthAccessStore((state) => state.mode);
  const [reverseTarget, setReverseTarget] = useState<Production | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [brickSizeId, setBrickSizeId] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const [machineId, setMachineId] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [legacyShift, setLegacyShift] = useState('');
  const [supervisorUserId, setSupervisorUserId] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | 'POSTED' | 'REVERSED'>('');
  const [overrideFilter, setOverrideFilter] = useState<'' | 'YES' | 'NO'>('');

  const optionsQuery = useQuery({
    queryKey: ['production', 'history-filter-options', plantId],
    queryFn: () => productionApi.historyFilterOptions(plantId ?? undefined),
  });

  const historyFilters = {
    plantId: plantId ?? undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    brickSizeId: brickSizeId || undefined,
    recipeId: recipeId || undefined,
    machineId: machineId || undefined,
    shiftId: shiftId || undefined,
    legacyShift: legacyShift || undefined,
    supervisorUserId: supervisorUserId || undefined,
    status: statusFilter || undefined,
    hasMaterialOverride:
      overrideFilter === 'YES' ? true : overrideFilter === 'NO' ? false : undefined,
  };

  const query = useQuery({
    queryKey: ['production', 'history', historyFilters],
    queryFn: () => productionApi.list(historyFilters),
  });

  const rows = useMemo(
    () => [...(query.data ?? [])].sort(
      (a, b) => new Date(b.productionDate).getTime() - new Date(a.productionDate).getTime()
    ),
    [query.data]
  );

  const canReverse = user?.role.name === 'Owner' || user?.role.name === 'Manager';
  const options = optionsQuery.data;
  const activeFilterCount = [
    dateFrom,
    dateTo,
    brickSizeId,
    recipeId,
    machineId,
    shiftId,
    legacyShift,
    supervisorUserId,
    statusFilter,
    overrideFilter,
  ].filter(Boolean).length;

  const resetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setBrickSizeId('');
    setRecipeId('');
    setMachineId('');
    setShiftId('');
    setLegacyShift('');
    setSupervisorUserId('');
    setStatusFilter('');
    setOverrideFilter('');
  };

  const submitReverse = async () => {
    if (!reverseTarget || busy) return;
    if (access !== 'OPERATIONAL') {
      setFeedback('Production reversal is online-only. Reconnect and try again.');
      return;
    }
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setFeedback('Enter a clear reversal reason.');
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      await productionApi.reverse(reverseTarget.id, {
        reason: trimmed,
        idempotencyKey: Crypto.randomUUID(),
      });
      setReverseTarget(null);
      setReason('');
      await query.refetch();
    } catch (error: any) {
      const message =
        error?.response?.data?.error?.userMessage ??
        error?.response?.data?.message ??
        error?.message ??
        'Unable to reverse this production.';
      setFeedback(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={s.safe} contentStyle={s.content}>
      <BrickScreenHeader
        title="Production history"
        subtitle="Review posted and reversed production entries"
        illustration={<ProductionHeaderIllustration width={118} height={100} />}
        showBack
        onBack={() => router.back()}
        delay={0}
      />

      <ScrollView contentContainerStyle={s.body}>
        <View style={s.filterBar}>
          <View style={{ flex: 1 }}>
            <Text style={s.filterTitle}>History filters</Text>
            <Text style={s.filterSub}>
              {activeFilterCount ? `${activeFilterCount} active filter${activeFilterCount === 1 ? '' : 's'}` : 'Showing all accessible history'}
            </Text>
          </View>
          {activeFilterCount ? (
            <Pressable style={s.clearFilters} onPress={resetFilters}>
              <Text style={s.clearFiltersText}>Reset</Text>
            </Pressable>
          ) : null}
          <Pressable style={s.filterButton} onPress={() => setFiltersOpen(true)}>
            <SlidersHorizontal size={16} color="#FFFFFF" />
            <Text style={s.filterButtonText}>Filter</Text>
          </Pressable>
        </View>

        {feedback ? (
          <View style={s.feedback}>
            <AlertTriangle size={16} color="#B45309" />
            <Text style={s.feedbackText}>{feedback}</Text>
          </View>
        ) : null}

        {query.isLoading ? (
          <View style={s.center}>
            <ActivityIndicator />
            <Text style={s.muted}>Loading production history…</Text>
          </View>
        ) : null}

        {query.isError ? (
          <Pressable style={s.feedback} onPress={() => void query.refetch()}>
            <AlertTriangle size={16} color="#B45309" />
            <Text style={s.feedbackText}>Unable to load production history. Tap to retry.</Text>
          </Pressable>
        ) : null}

        {!query.isLoading && !query.isError && rows.length === 0 ? (
          <View style={s.center}>
            <Text style={s.title}>No production history</Text>
            <Text style={s.muted}>Posted production entries will appear here.</Text>
          </View>
        ) : null}

        {rows.map((row) => {
          const reversed = row.status === 'REVERSED';
          return (
            <View key={row.id} style={s.card}>
              <View style={s.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={s.title}>{row.brickSize?.name ?? 'Production'}</Text>
                  <Text style={s.muted}>{formatDate(row.productionDate, locale)}</Text>
                </View>
                <View style={[s.badge, reversed ? s.badgeReversed : s.badgePosted]}>
                  <Text style={[s.badgeText, reversed ? s.badgeTextReversed : s.badgeTextPosted]}>
                    {reversed ? 'REVERSED' : 'POSTED'}
                  </Text>
                </View>
              </View>

              <View style={s.metrics}>
                <View>
                  <Text style={s.metricLabel}>Quantity</Text>
                  <Text style={s.metricValue}>{formatNumber(Number(row.quantityProduced || 0), locale, 0)} bricks</Text>
                </View>
                {row.machineName ? (
                  <View>
                    <Text style={s.metricLabel}>Machine</Text>
                    <Text style={s.metricValue}>{row.machineName}</Text>
                  </View>
                ) : null}
                {row.shiftName || row.shift ? (
                  <View>
                    <Text style={s.metricLabel}>Shift</Text>
                    <Text style={s.metricValue}>{row.shiftName ?? row.shift}</Text>
                  </View>
                ) : null}
              </View>

              {reversed && row.reversalReason ? (
                <Text style={s.reason}>Reason: {row.reversalReason}</Text>
              ) : null}

              {canReverse ? (
                <View style={s.actions}>
                  {!reversed ? (
                    <Pressable
                      style={[s.actionButton, s.reverseButton]}
                      onPress={() => {
                        setFeedback(null);
                        setReason('');
                        setReverseTarget(row);
                      }}
                    >
                      <RotateCcw size={15} color="#BE123C" />
                      <Text style={s.reverseText}>Reverse</Text>
                    </Pressable>
                  ) : row.correction ? (
                    <View style={[s.actionButton, s.doneButton]}>
                      <Text style={s.doneText}>Corrected</Text>
                    </View>
                  ) : (
                    <Pressable
                      style={[s.actionButton, s.correctButton]}
                      disabled={access !== 'OPERATIONAL'}
                      onPress={() =>
                        router.push({
                          pathname: '/production/new',
                          params: { correctFrom: row.id },
                        })
                      }
                    >
                      <Wrench size={15} color="#FFFFFF" />
                      <Text style={s.correctText}>Correct Entry</Text>
                    </Pressable>
                  )}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      <Modal
        transparent
        animationType="slide"
        visible={filtersOpen}
        onRequestClose={() => setFiltersOpen(false)}
      >
        <View style={s.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFiltersOpen(false)} />
          <View style={s.filterSheet}>
            <View style={s.filterSheetHeader}>
              <View>
                <Text style={s.modalTitle}>Filter production history</Text>
                <Text style={s.modalText}>Filters apply on the server before results are returned.</Text>
              </View>
              <Pressable onPress={() => setFiltersOpen(false)} style={s.closeButton}>
                <X size={19} color="#475569" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={s.filterSheetBody}>
              <Text style={s.filterLabel}>Date range (YYYY-MM-DD)</Text>
              <View style={s.dateRow}>
                <TextInput
                  value={dateFrom}
                  onChangeText={setDateFrom}
                  placeholder="From"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  style={[s.filterInput, { flex: 1 }]}
                />
                <TextInput
                  value={dateTo}
                  onChangeText={setDateTo}
                  placeholder="To"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  style={[s.filterInput, { flex: 1 }]}
                />
              </View>

              <FilterGroup
                title="Status"
                value={statusFilter}
                onChange={(value) => setStatusFilter(value as '' | 'POSTED' | 'REVERSED')}
                options={[
                  { value: '', label: 'All' },
                  { value: 'POSTED', label: 'Posted' },
                  { value: 'REVERSED', label: 'Reversed' },
                ]}
              />

              <FilterGroup
                title="Material override"
                value={overrideFilter}
                onChange={(value) => setOverrideFilter(value as '' | 'YES' | 'NO')}
                options={[
                  { value: '', label: 'All' },
                  { value: 'YES', label: 'With override' },
                  { value: 'NO', label: 'No override' },
                ]}
              />

              <FilterGroup
                title="Brick / Product"
                value={brickSizeId}
                onChange={setBrickSizeId}
                options={[
                  { value: '', label: 'All' },
                  ...(options?.bricks ?? []).map((row) => ({
                    value: row.id,
                    label: `${row.name}${row.status === 'INACTIVE' ? ' · inactive' : ''}`,
                  })),
                ]}
              />

              <FilterGroup
                title="Recipe"
                value={recipeId}
                onChange={setRecipeId}
                options={[
                  { value: '', label: 'All' },
                  ...(options?.recipes ?? []).map((row) => ({
                    value: row.id,
                    label: `${row.name}${!row.isActive ? ' · inactive' : ''}`,
                  })),
                ]}
              />

              <FilterGroup
                title="Machine"
                value={machineId}
                onChange={setMachineId}
                options={[
                  { value: '', label: 'All' },
                  ...(options?.machines ?? []).map((row) => ({
                    value: row.id,
                    label: `${row.name}${row.status === 'INACTIVE' ? ' · inactive' : ''}`,
                  })),
                ]}
              />

              <FilterGroup
                title="Structured shift"
                value={shiftId}
                onChange={setShiftId}
                options={[
                  { value: '', label: 'All' },
                  ...(options?.shifts ?? []).map((row) => ({
                    value: row.id,
                    label: `${row.name}${row.status === 'INACTIVE' ? ' · inactive' : ''}`,
                  })),
                ]}
              />

              <FilterGroup
                title="Legacy shift"
                value={legacyShift}
                onChange={setLegacyShift}
                options={[
                  { value: '', label: 'All' },
                  ...(options?.legacyShifts ?? []).map((value) => ({ value, label: value })),
                ]}
              />

              <FilterGroup
                title="Supervisor"
                value={supervisorUserId}
                onChange={setSupervisorUserId}
                options={[
                  { value: '', label: 'All' },
                  ...(options?.supervisors ?? []).map((row) => ({
                    value: row.id,
                    label: `${row.fullName}${row.status === 'INACTIVE' ? ' · inactive' : ''}`,
                  })),
                ]}
              />
            </ScrollView>

            <View style={s.filterFooter}>
              <Pressable style={s.cancel} onPress={resetFilters}>
                <Text style={s.cancelText}>Reset</Text>
              </Pressable>
              <Pressable style={s.applyFilterButton} onPress={() => setFiltersOpen(false)}>
                <Text style={s.confirmText}>Apply filters</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        animationType="slide"
        visible={Boolean(reverseTarget)}
        onRequestClose={() => !busy && setReverseTarget(null)}
      >
        <View style={s.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => !busy && setReverseTarget(null)} />
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Reverse production?</Text>
            <Text style={s.modalText}>
              The original record will remain in history. BrickOps will reverse stock only if the produced stock is still safely available.
            </Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Reason, e.g. quantity entered incorrectly"
              placeholderTextColor="#94A3B8"
              multiline
              maxLength={500}
              style={s.reasonInput}
            />
            <View style={s.modalActions}>
              <Pressable disabled={busy} style={s.cancel} onPress={() => setReverseTarget(null)}>
                <Text style={s.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable disabled={busy} style={s.confirm} onPress={() => void submitReverse()}>
                {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={s.confirmText}>Reverse</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function FilterGroup({
  title,
  value,
  onChange,
  options,
}: {
  title: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.filterLabel}>{title}</Text>
      <View style={s.filterChoices}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={`${title}-${option.value || 'all'}`}
              onPress={() => onChange(option.value)}
              style={[s.filterChoice, selected && s.filterChoiceSelected]}
            >
              <Text
                numberOfLines={1}
                style={[s.filterChoiceText, selected && s.filterChoiceTextSelected]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 12 },
  filterBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 12 },
  filterTitle: { color: '#0F172A', fontSize: 13, fontWeight: '800' },
  filterSub: { color: '#64748B', fontSize: 10.5, marginTop: 2 },
  filterButton: { minHeight: 38, borderRadius: 11, paddingHorizontal: 12, backgroundColor: '#0F766E', flexDirection: 'row', alignItems: 'center', gap: 6 },
  filterButtonText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  clearFilters: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 8 },
  clearFiltersText: { color: '#BE123C', fontSize: 11, fontWeight: '700' },
  center: { padding: 28, alignItems: 'center', gap: 8 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 18, padding: 15, gap: 12 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { color: '#0F172A', fontSize: 15, fontWeight: '700' },
  muted: { color: '#64748B', fontSize: 12, marginTop: 3 },
  badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
  badgePosted: { backgroundColor: '#DCFCE7' },
  badgeReversed: { backgroundColor: '#FFE4E6' },
  badgeText: { fontSize: 10, fontWeight: '800' },
  badgeTextPosted: { color: '#047857' },
  badgeTextReversed: { color: '#BE123C' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  metricLabel: { color: '#64748B', fontSize: 10 },
  metricValue: { color: '#334155', fontSize: 12, fontWeight: '600', marginTop: 2 },
  reason: { color: '#9F1239', fontSize: 12, lineHeight: 18, backgroundColor: '#FFF1F2', padding: 9, borderRadius: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  actionButton: { minHeight: 38, borderRadius: 11, paddingHorizontal: 14, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  reverseButton: { backgroundColor: '#FFF1F2', borderWidth: 1, borderColor: '#FECDD3' },
  reverseText: { color: '#BE123C', fontSize: 12, fontWeight: '700' },
  correctButton: { backgroundColor: '#D97706' },
  correctText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  doneButton: { backgroundColor: '#F1F5F9' },
  doneText: { color: '#64748B', fontSize: 12, fontWeight: '700' },
  feedback: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 12, padding: 11 },
  feedbackText: { flex: 1, color: '#92400E', fontSize: 12, lineHeight: 18 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.35)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28 },
  filterSheet: { maxHeight: '88%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  filterSheetHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, padding: 18, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  closeButton: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  filterSheetBody: { padding: 18, gap: 18 },
  filterLabel: { color: '#334155', fontSize: 12, fontWeight: '800' },
  dateRow: { flexDirection: 'row', gap: 9 },
  filterInput: { minHeight: 44, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 11, paddingHorizontal: 11, color: '#0F172A', fontSize: 12 },
  filterChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  filterChoice: { maxWidth: '100%', minHeight: 34, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#FFFFFF', paddingHorizontal: 11 },
  filterChoiceSelected: { borderColor: '#0F766E', backgroundColor: '#CCFBF1' },
  filterChoiceText: { color: '#475569', fontSize: 10.5, fontWeight: '600' },
  filterChoiceTextSelected: { color: '#115E59', fontWeight: '800' },
  filterFooter: { flexDirection: 'row', gap: 10, padding: 18, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  applyFilterButton: { flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: '#0F766E', alignItems: 'center', justifyContent: 'center' },
  modalTitle: { color: '#0F172A', fontSize: 18, fontWeight: '800' },
  modalText: { color: '#64748B', fontSize: 13, lineHeight: 20, marginTop: 8 },
  reasonInput: { minHeight: 92, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, marginTop: 16, padding: 12, color: '#0F172A', textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancel: { flex: 1, minHeight: 46, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#475569', fontWeight: '700' },
  confirm: { flex: 1, minHeight: 46, backgroundColor: '#BE123C', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  confirmText: { color: '#FFFFFF', fontWeight: '800' },
});
