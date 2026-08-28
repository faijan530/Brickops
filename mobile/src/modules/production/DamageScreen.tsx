import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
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
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  CloudRain,
  Flame,
  Layers,
  RotateCcw,
  Save,
  ShieldAlert,
  Sun,
  Truck,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { ProductionHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatDate, formatNumber } from '@/core/i18n';
import { managementApi, type PlantOption } from '@/modules/management/api';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { productionApi } from './api';

export interface ReasonOption {
  id: 'DRYING_DAMAGE' | 'RAIN_DAMAGE' | 'PRODUCTION_DEFECT' | 'TRANSPORT_DAMAGE' | 'OTHER';
  labelKey: string;
  defaultLabel: string;
  description: string;
  icon: (props: { size: number; color: string }) => React.ReactElement;
}

export const DAMAGE_REASONS: ReasonOption[] = [
  {
    id: 'DRYING_DAMAGE',
    labelKey: 'production.dryingDamage',
    defaultLabel: 'Broken During Drying',
    description: 'Cracking or warping during drying',
    icon: (p) => <Sun {...p} strokeWidth={2.2} />,
  },
  {
    id: 'RAIN_DAMAGE',
    labelKey: 'production.rainDamage',
    defaultLabel: 'Rain Damage',
    description: 'Moisture, wash-off, or wet weather',
    icon: (p) => <CloudRain {...p} strokeWidth={2.2} />,
  },
  {
    id: 'PRODUCTION_DEFECT',
    labelKey: 'production.productionDefect',
    defaultLabel: 'Production / Kiln Defect',
    description: 'Under-fired, over-burnt or batch flaw',
    icon: (p) => <Flame {...p} strokeWidth={2.2} />,
  },
  {
    id: 'TRANSPORT_DAMAGE',
    labelKey: 'production.transportDamage',
    defaultLabel: 'Handling / Loading',
    description: 'Damaged in transit or site movement',
    icon: (p) => <Truck {...p} strokeWidth={2.2} />,
  },
  {
    id: 'OTHER',
    labelKey: 'production.otherDamage',
    defaultLabel: 'Other / Breakage',
    description: 'Miscellaneous breakage (notes required)',
    icon: (p) => <Layers {...p} strokeWidth={2.2} />,
  },
];

const QUICK_QUANTITIES = [50, 100, 250, 500, 1000];

/**
 * Sanitizes notes to strip raw database UUIDs and developer debug strings
 */
function cleanNoteDisplay(notes?: string | null): string {
  if (!notes) return 'Damaged / Defective';
  const raw = notes.trim();
  if (!raw) return 'Damaged / Defective';

  const cleaned = raw
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
    .replace(/\b[a-f0-9]{24,}\b/gi, '')
    .replace(/\b(?:damage|sale|production|purchase|adjustment|reference|internal|db)\s+id:?\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.:;])/g, '$1')
    .trim();

  return cleaned || 'Damaged / Defective';
}

export function DamageScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const globalPlantId = useAppStore((s) => s.activePlantId);
  const setGlobalPlantId = useAppStore((s) => s.setActivePlantId);
  const syncSummary = useAppStore((s) => s.sync);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  // Durable options for plants and bricks
  const plantOptions = useDurableOptions<PlantOption[]>({
    namespace: 'production:plants',
    queryKey: ['masters', 'plants'],
    queryFn: managementApi.plants,
    empty: [],
  });

  const bricksQuery = useQuery({
    queryKey: ['masters', 'bricks'],
    queryFn: managementApi.bricks,
  });

  const activePlants = plantOptions.data ?? [];
  const [selectedPlantId, setSelectedPlantId] = useState<string>(globalPlantId ?? '');

  // Keep selectedPlantId in sync with activePlants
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

  const ledgerQuery = useQuery({
    queryKey: ['production', 'ledger', effectivePlantId],
    queryFn: () => productionApi.ledger(effectivePlantId || undefined),
    enabled: Boolean(effectivePlantId),
  });

  const rawBricksList = useMemo(() => bricksQuery.data ?? [], [bricksQuery.data]);
  const activeBricks = useMemo(
    () => rawBricksList.filter((b: any) => b.status === 'ACTIVE' || !b.status),
    [rawBricksList]
  );

  const [selectedBrickId, setSelectedBrickId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [reason, setReason] = useState<ReasonOption['id']>('DRYING_DAMAGE');
  const [isReasonModalOpen, setIsReasonModalOpen] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const effectiveBrickId = selectedBrickId || (activeBricks.length > 0 ? activeBricks[0]?.id ?? '' : '');

  const selectedReasonOption = useMemo(
    () => DAMAGE_REASONS.find((r) => r.id === reason) ?? DAMAGE_REASONS[0],
    [reason]
  );

  // Recent damage entries from ledger
  const recentDamages = useMemo(() => {
    const data = ledgerQuery.data;
    const items = Array.isArray(data) ? data : (data as any)?.items ?? [];
    return items.filter((x: any) => x.ledgerType === 'DAMAGE_OUT').slice(0, 10);
  }, [ledgerQuery.data]);

  const totalDamagedCount = useMemo(() => {
    return recentDamages.reduce(
      (acc: number, curr: any) => acc + Math.abs(Number(curr.quantity) || 0),
      0
    );
  }, [recentDamages]);

  const handleQuickAddQty = (amount: number) => {
    const current = parseInt(quantity, 10) || 0;
    setQuantity(String(current + amount));
    setFeedback(null);
  };

  const handleClearQty = () => {
    setQuantity('');
    setFeedback(null);
  };

  const handleSave = async () => {
    setFeedback(null);
    const qtyNum = Number(quantity);

    if (!effectivePlantId) {
      setFeedback({
        type: 'error',
        message: t('production.plantRequired', { defaultValue: 'Please select an active plant.' }),
      });
      return;
    }

    if (!effectiveBrickId) {
      setFeedback({
        type: 'error',
        message: t('production.brickRequired', { defaultValue: 'Please select a brick size.' }),
      });
      return;
    }

    if (!qtyNum || qtyNum <= 0) {
      setFeedback({
        type: 'error',
        message: t('production.quantityRequired', { defaultValue: 'Please enter a valid positive damaged quantity.' }),
      });
      return;
    }

    // Parity with Admin validation: OTHER reason requires notes
    if (reason === 'OTHER' && !notes.trim()) {
      setFeedback({
        type: 'error',
        message: t('production.notesRequiredForOther', {
          defaultValue: 'Notes are required when the damage cause is set to "Other / Breakage".',
        }),
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await productionApi.damage({
        plantId: effectivePlantId,
        brickSizeId: effectiveBrickId,
        quantity: qtyNum,
        reason,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        idempotencyKey: Crypto.randomUUID(),
      });

      setQuantity('');
      setNotes('');
      setFeedback({
        type: 'success',
        message: t('sync.savedToBrickOps', { defaultValue: 'Damage record saved successfully and inventory adjusted.' }),
      });

      await Promise.all([
        qc.invalidateQueries({ queryKey: ['production', 'ledger'] }),
        qc.invalidateQueries({ queryKey: ['finished-stock'] }),
        qc.invalidateQueries({ queryKey: ['production'] }),
      ]);
    } catch {
      setFeedback({
        type: 'error',
        message: t('production.onlineOnlyDamage', {
          defaultValue: 'Could not record damage entry. Please check your connection and try again.',
        }),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isNotesRequired = reason === 'OTHER';

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Reusable Mint Header */}
      <BrickScreenHeader
        title={t('production.damage', { defaultValue: 'Damage / breakage' })}
        subtitle={t('production.damageDesc', {
          defaultValue: 'Log broken or defective bricks\nand adjust inventory',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {/* 2. Top Sync / Offline Status Bar (Admin Parity) */}
        <MotionView delay={20} duration={240} translateY={4}>
          <View style={s.syncStatusBar}>
            <View style={s.syncStatusLeft}>
              <View style={s.syncPulseDot} />
              <Text style={s.syncStatusHealthText}>Sync health: <Text style={s.syncBold}>Healthy</Text></Text>
            </View>
            <View style={s.syncCountersRow}>
              <Text style={s.syncCounterText}>Queued: <Text style={s.syncBold}>{syncSummary.pending}</Text></Text>
              <View style={s.syncDivider} />
              <Text style={s.syncCounterText}>Synced: <Text style={s.syncBold}>Live</Text></Text>
            </View>
          </View>
        </MotionView>

        {/* 3. Top Total Logged Breakage Banner */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.summaryCard}>
            <View style={s.summaryIconTile}>
              <ShieldAlert size={24} color="#DC2626" strokeWidth={2.3} />
            </View>
            <View style={s.summaryCol}>
              <Text style={s.summaryLabel}>
                {t('production.recentDamageTotal', { defaultValue: 'Total Logged Breakage' })}
              </Text>
              <Text style={s.summaryValue}>
                {formatNumber(totalDamagedCount, locale)} pcs
              </Text>
            </View>
            <PressableMotion
              scaleOnPress={0.95}
              style={s.ledgerShortcutBtn}
              onPress={() => router.push('/production/ledger')}
              accessibilityRole="button"
            >
              <Text style={s.ledgerShortcutText}>
                {t('production.viewLedger', { defaultValue: 'Ledger' })}
              </Text>
              <ChevronRight size={14} color="#DC2626" strokeWidth={2.5} />
            </PressableMotion>
          </View>
        </MotionView>

        {/* 4. Plant Selector (Admin Parity) */}
        {activePlants.length > 1 ? (
          <MotionView delay={35} duration={240} translateY={6}>
            <View style={s.formSection}>
              <Text style={s.fieldLabel}>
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

        {/* 5. Damage Recording Form Card */}
        <MotionView delay={40} duration={260} translateY={6}>
          <View style={s.formWrapper}>
            {/* Field: Select Brick Size */}
            <View style={s.fieldHeaderRow}>
              <Text style={s.fieldLabel}>
                {t('production.brickSize', { defaultValue: 'Brick Size *' })}
              </Text>
              {activeBricks.length > 0 ? (
                <Text style={s.fieldCountHint}>{activeBricks.length} types available</Text>
              ) : null}
            </View>

            {bricksQuery.isLoading ? (
              <ActivityIndicator size="small" color="#0B8F52" style={{ marginVertical: 10 }} />
            ) : (
              <View style={s.brickChipsRow}>
                {activeBricks.map((b) => {
                  const isSelected = effectiveBrickId === b.id;
                  return (
                    <PressableMotion
                      key={b.id}
                      scaleOnPress={0.97}
                      style={[
                        s.brickChip,
                        isSelected ? s.brickChipSelected : s.brickChipUnselected,
                      ]}
                      onPress={() => {
                        setSelectedBrickId(b.id);
                        setFeedback(null);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <View style={s.brickChipHeader}>
                        <Text
                          style={[
                            s.brickChipName,
                            isSelected ? s.brickChipNameSelected : s.brickChipNameUnselected,
                          ]}
                          numberOfLines={1}
                        >
                          {b.name}
                        </Text>
                        {isSelected ? (
                          <View style={s.selectedCheckBadge}>
                            <Check size={12} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        ) : null}
                      </View>
                      {b.sizeLabel ? (
                        <Text
                          style={[
                            s.brickChipSize,
                            isSelected ? s.brickChipSizeSelected : s.brickChipSizeUnselected,
                          ]}
                        >
                          {b.sizeLabel}
                        </Text>
                      ) : null}
                    </PressableMotion>
                  );
                })}
              </View>
            )}

            {/* Field: Cause of Damage / Reason (Scalable Dropdown) */}
            <View style={[s.fieldHeaderRow, { marginTop: 18 }]}>
              <Text style={s.fieldLabel}>
                {t('production.reason', { defaultValue: 'Reason *' })}
              </Text>
              <Pressable
                onPress={() => setIsReasonModalOpen(true)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Change reason"
              >
                <Text style={s.fieldActionHint}>Change</Text>
              </Pressable>
            </View>

            <PressableMotion
              scaleOnPress={0.98}
              style={s.dropdownTrigger}
              onPress={() => setIsReasonModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Select damage reason"
            >
              <View style={s.dropdownTriggerIconTile}>
                {selectedReasonOption ? (
                  <selectedReasonOption.icon size={18} color="#DC2626" />
                ) : (
                  <Layers size={18} color="#DC2626" />
                )}
              </View>

              <View style={s.dropdownTriggerTextCol}>
                <Text style={s.dropdownTriggerTitle} numberOfLines={1}>
                  {selectedReasonOption
                    ? t(selectedReasonOption.labelKey, { defaultValue: selectedReasonOption.defaultLabel })
                    : 'Select Reason'}
                </Text>
                <Text style={s.dropdownTriggerSubtitle} numberOfLines={1}>
                  {selectedReasonOption?.description ?? 'Choose reason'}
                </Text>
              </View>

              <View style={s.dropdownChevronBadge}>
                <ChevronDown size={18} color="#64748B" strokeWidth={2.2} />
              </View>
            </PressableMotion>

            {/* Field: Quantity Damaged */}
            <View style={[s.fieldHeaderRow, { marginTop: 18 }]}>
              <Text style={s.fieldLabel}>
                {t('production.quantityDamaged', { defaultValue: 'Quantity Damaged *' })}
              </Text>
              {quantity ? (
                <Pressable onPress={handleClearQty} hitSlop={6}>
                  <Text style={s.clearQtyAction}>Clear</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={s.qtyInputRow}>
              <TextInput
                style={s.qtyInput}
                value={quantity}
                onChangeText={(v) => {
                  setQuantity(v);
                  setFeedback(null);
                }}
                keyboardType="numeric"
                placeholder="e.g. 50"
                placeholderTextColor="#94A3B8"
              />
              <View style={s.qtyUnitBadge}>
                <Text style={s.qtyUnitText}>pcs</Text>
              </View>
            </View>

            {/* Quick Quantity Chips */}
            <View style={s.quickQtyRow}>
              {QUICK_QUANTITIES.map((q) => (
                <PressableMotion
                  key={q}
                  scaleOnPress={0.94}
                  style={s.quickQtyChip}
                  onPress={() => handleQuickAddQty(q)}
                  accessibilityRole="button"
                >
                  <Text style={s.quickQtyText}>+{q}</Text>
                </PressableMotion>
              ))}
            </View>

            {/* Field: Notes */}
            <View style={[s.fieldHeaderRow, { marginTop: 18 }]}>
              <Text style={s.fieldLabel}>
                {isNotesRequired
                  ? t('production.notesRequired', { defaultValue: 'Notes (Required for Other) *' })
                  : t('production.notesOptional', { defaultValue: 'Notes (Optional)' })}
              </Text>
            </View>

            <TextInput
              style={[
                s.notesInput,
                isNotesRequired && !notes.trim() && s.notesInputHighlight,
              ]}
              value={notes}
              onChangeText={(v) => {
                setNotes(v);
                setFeedback(null);
              }}
              placeholder={
                isNotesRequired
                  ? 'Please specify the exact damage or defect reason…'
                  : 'Any additional information or batch remarks…'
              }
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
            />

            {/* Feedback Alert */}
            {feedback ? (
              <View
                style={[
                  s.feedbackBanner,
                  feedback.type === 'success'
                    ? s.feedbackSuccess
                    : s.feedbackError,
                ]}
              >
                {feedback.type === 'error' ? (
                  <AlertTriangle size={16} color="#DC2626" strokeWidth={2.2} />
                ) : (
                  <Check size={16} color="#0B8F52" strokeWidth={2.2} />
                )}
                <Text
                  style={[
                    s.feedbackText,
                    feedback.type === 'success'
                      ? s.feedbackTextSuccess
                      : s.feedbackTextError,
                  ]}
                >
                  {feedback.message}
                </Text>
              </View>
            ) : null}

            {/* Primary Action Button */}
            <View style={s.actionBtnRow}>
              <PressableMotion
                scaleOnPress={0.97}
                style={[
                  s.submitButton,
                  isSubmitting && s.submitButtonDisabled,
                ]}
                onPress={() => void handleSave()}
                disabled={isSubmitting}
                accessibilityRole="button"
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Save size={18} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={s.submitButtonText}>
                      {t('production.saveDamage', { defaultValue: 'Save Damage Entry' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </View>
          </View>
        </MotionView>

        {/* 6. Recent Damaged Bricks History */}
        <View style={s.sectionHeaderRow}>
          <View style={s.sectionHeaderLeft}>
            <Text style={s.sectionTitle}>
              {t('production.recentDamages', { defaultValue: 'Recent Breakage Logs' })}
            </Text>
          </View>
          <View style={s.countBadgeWrap}>
            <Text style={s.countBadgeText}>
              {recentDamages.length} {recentDamages.length === 1 ? 'entry' : 'entries'}
            </Text>
          </View>
        </View>

        {recentDamages.length === 0 ? (
          <View style={s.emptyHistoryCard}>
            <View style={s.emptyIconTile}>
              <ShieldAlert size={28} color="#0B8F52" strokeWidth={2.2} />
            </View>
            <Text style={s.emptyHistoryTitle}>
              {t('production.noDamages', { defaultValue: 'No breakage logged recently' })}
            </Text>
            <Text style={s.emptyHistoryText}>
              Damaged or broken brick logs will appear here and deduct automatically from finished stock.
            </Text>
          </View>
        ) : (
          recentDamages.map((item: any, idx: number) => {
            const brickName = item.brickSize?.name ?? 'Standard Brick';
            const sizeLabel = item.brickSize?.sizeLabel ? ` (${item.brickSize.sizeLabel})` : '';
            const qtyNum = Math.abs(Number(item.quantity) || 0);
            const cleanedNote = cleanNoteDisplay(item.notes);

            return (
              <MotionView
                key={item.id ?? idx}
                delay={40 + idx * 20}
                duration={220}
                translateY={4}
              >
                <View style={s.historyCard}>
                  <View style={s.historyCardTop}>
                    <View style={s.historyIconTile}>
                      <ShieldAlert size={18} color="#DC2626" strokeWidth={2.3} />
                    </View>

                    <View style={s.historyTitleCol}>
                      <Text style={s.historyBrickName} numberOfLines={1}>
                        {brickName}
                        <Text style={s.historyBrickSize}>{sizeLabel}</Text>
                      </Text>
                      <Text style={s.historyReason} numberOfLines={1}>
                        {cleanedNote}
                      </Text>
                    </View>

                    <View style={s.historyQtyPill}>
                      <Text style={s.historyQtyText}>
                        -{formatNumber(qtyNum, locale)} pcs
                      </Text>
                    </View>
                  </View>

                  <View style={s.historyCardFooter}>
                    <View style={s.footerItem}>
                      <Calendar size={12} color="#0B8F52" strokeWidth={2.2} />
                      <Text style={s.historyDateText}>
                        {item.createdAt ? formatDate(item.createdAt, locale) : 'Recent'}
                      </Text>
                    </View>

                    {item.createdByUser?.fullName ? (
                      <>
                        <View style={s.footerDot} />
                        <View style={s.footerItem}>
                          <User size={12} color="#64748B" strokeWidth={2.2} />
                          <Text style={s.historyUserText} numberOfLines={1}>
                            {item.createdByUser.fullName}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </View>
                </View>
              </MotionView>
            );
          })
        )}
      </View>

      {/* 7. Reason Selection Bottom Sheet Modal (Future-proof for unlimited reasons) */}
      <Modal
        visible={isReasonModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsReasonModalOpen(false)}
      >
        <Pressable
          style={s.modalOverlay}
          onPress={() => setIsReasonModalOpen(false)}
        >
          <Pressable
            style={s.modalContainer}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <View style={s.modalDragIndicator} />

            {/* Modal Header */}
            <View style={s.modalHeader}>
              <View style={s.modalHeaderLeft}>
                <View style={s.modalHeaderIconTile}>
                  <ShieldAlert size={18} color="#DC2626" strokeWidth={2.2} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.modalTitle}>
                    {t('production.selectReasonTitle', { defaultValue: 'Select Damage Reason' })}
                  </Text>
                  <Text style={s.modalSubtitle}>
                    {t('production.selectReasonSubtitle', {
                      defaultValue: 'Choose root cause for broken or defective bricks',
                    })}
                  </Text>
                </View>
              </View>

              <Pressable
                style={s.modalCloseBtn}
                onPress={() => setIsReasonModalOpen(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X size={18} color="#64748B" strokeWidth={2.5} />
              </Pressable>
            </View>

            {/* Modal Scrollable Reason Options List */}
            <ScrollView
              style={s.modalScroll}
              contentContainerStyle={s.modalScrollContent}
              showsVerticalScrollIndicator={true}
            >
              {DAMAGE_REASONS.map((r) => {
                const isSelected = reason === r.id;
                const IconComp = r.icon;
                return (
                  <PressableMotion
                    key={r.id}
                    scaleOnPress={0.98}
                    style={[
                      s.modalReasonItem,
                      isSelected ? s.modalReasonItemSelected : s.modalReasonItemUnselected,
                    ]}
                    onPress={() => {
                      setReason(r.id);
                      setIsReasonModalOpen(false);
                      setFeedback(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <View
                      style={[
                        s.modalReasonIconTile,
                        isSelected ? s.modalReasonIconTileSelected : s.modalReasonIconTileUnselected,
                      ]}
                    >
                      <IconComp size={18} color={isSelected ? '#DC2626' : '#64748B'} />
                    </View>

                    <View style={s.modalReasonTextCol}>
                      <Text
                        style={[
                          s.modalReasonLabel,
                          isSelected ? s.modalReasonLabelSelected : s.modalReasonLabelUnselected,
                        ]}
                        numberOfLines={1}
                      >
                        {t(r.labelKey, { defaultValue: r.defaultLabel })}
                      </Text>
                      <Text style={s.modalReasonDesc} numberOfLines={1}>
                        {r.description}
                      </Text>
                    </View>

                    {isSelected ? (
                      <View style={s.modalReasonCheckBadge}>
                        <Check size={12} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : (
                      <View style={s.modalReasonRadioCircle} />
                    )}
                  </PressableMotion>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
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

  /* Sync / Offline status bar */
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

  /* Summary Card */
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FFE4E6',
    padding: 14,
    marginBottom: 16,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  summaryIconTile: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  summaryCol: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#E11D48',
    letterSpacing: -0.3,
  },
  ledgerShortcutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ledgerShortcutText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* Plant Section */
  formSection: {
    marginBottom: 14,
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

  /* Form Container */
  formWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 16,
    marginBottom: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  fieldCountHint: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  fieldActionHint: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0B8F52',
  },
  clearQtyAction: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* Brick Selection Grid */
  brickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  brickChip: {
    flex: 1,
    minWidth: '46%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  brickChipSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0B8F52',
  },
  brickChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#ECEEF2',
  },
  brickChipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  brickChipName: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
  },
  brickChipNameSelected: {
    color: '#078A45',
  },
  brickChipNameUnselected: {
    color: '#1E293B',
  },
  selectedCheckBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brickChipSize: {
    fontSize: 11.5,
    marginTop: 2,
  },
  brickChipSizeSelected: {
    color: '#059669',
    fontWeight: '600',
  },
  brickChipSizeUnselected: {
    color: '#64748B',
  },

  /* Scalable Reason Dropdown Trigger */
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#ECEEF2',
    backgroundColor: '#F8FAFC',
    gap: 10,
  },
  dropdownTriggerIconTile: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownTriggerTextCol: {
    flex: 1,
  },
  dropdownTriggerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownTriggerSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  dropdownChevronBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Quantity Field */
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#ECEEF2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
  },
  qtyInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyUnitBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  qtyUnitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },

  /* Quick Quantity Steppers */
  quickQtyRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  quickQtyChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickQtyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },

  /* Notes Input */
  notesInput: {
    minHeight: 74,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    textAlignVertical: 'top',
  },
  notesInputHighlight: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FFF5F5',
  },

  /* Feedback */
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    marginTop: 14,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  feedbackError: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  feedbackText: {
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  feedbackTextSuccess: {
    color: '#059669',
  },
  feedbackTextError: {
    color: '#DC2626',
  },

  /* Action Buttons */
  actionBtnRow: {
    marginTop: 16,
  },
  submitButton: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },

  /* Recent Breakage Logs */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  countBadgeWrap: {
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  countBadgeText: {
    fontSize: 12,
    color: '#0B8F52',
    fontWeight: '700',
  },

  /* Empty History */
  emptyHistoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconTile: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyHistoryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptyHistoryText: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 17,
  },

  /* History Card */
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 13,
    marginBottom: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  historyCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyIconTile: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  historyTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  historyBrickName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  historyBrickSize: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
  },
  historyReason: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  historyQtyPill: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 7,
  },
  historyQtyText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#E11D48',
  },
  historyCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
    gap: 6,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyDateText: {
    fontSize: 11.5,
    color: '#0B8F52',
    fontWeight: '600',
  },
  footerDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#CBD5E1',
  },
  historyUserText: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },

  /* Reason Bottom Sheet Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
    maxHeight: '75%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  modalDragIndicator: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 10,
  },
  modalHeaderIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  modalSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    maxHeight: 380,
  },
  modalScrollContent: {
    gap: 8,
    paddingVertical: 4,
  },
  modalReasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 12,
  },
  modalReasonItemSelected: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  modalReasonItemUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#ECEEF2',
  },
  modalReasonIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalReasonIconTileSelected: {
    backgroundColor: '#FFE4E6',
  },
  modalReasonIconTileUnselected: {
    backgroundColor: '#F1F5F9',
  },
  modalReasonTextCol: {
    flex: 1,
  },
  modalReasonLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  modalReasonLabelSelected: {
    color: '#E11D48',
  },
  modalReasonLabelUnselected: {
    color: '#1E293B',
  },
  modalReasonDesc: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  modalReasonCheckBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalReasonRadioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },
});
