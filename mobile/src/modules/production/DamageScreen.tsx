import React, { useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  ChevronRight,
  CloudRain,
  Flame,
  Layers,
  ShieldAlert,
  Sun,
  Truck,
  User,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { formatDate, formatNumber } from '@/core/i18n';
import { managementApi } from '@/modules/management/api';
import { productionApi } from './api';

interface ReasonOption {
  id: string;
  labelKey: string;
  defaultLabel: string;
  icon: (props: { size: number; color: string }) => React.ReactElement;
}

const DAMAGE_REASONS: ReasonOption[] = [
  {
    id: 'DRYING_DAMAGE',
    labelKey: 'production.dryingDamage',
    defaultLabel: 'Drying Damage',
    icon: (p) => <Sun {...p} strokeWidth={2.2} />,
  },
  {
    id: 'RAIN_DAMAGE',
    labelKey: 'production.rainDamage',
    defaultLabel: 'Rain Damage',
    icon: (p) => <CloudRain {...p} strokeWidth={2.2} />,
  },
  {
    id: 'PRODUCTION_DEFECT',
    labelKey: 'production.productionDefect',
    defaultLabel: 'Firing / Kiln Defect',
    icon: (p) => <Flame {...p} strokeWidth={2.2} />,
  },
  {
    id: 'TRANSPORT_DAMAGE',
    labelKey: 'production.transportDamage',
    defaultLabel: 'Handling / Loading',
    icon: (p) => <Truck {...p} strokeWidth={2.2} />,
  },
  {
    id: 'OTHER',
    labelKey: 'production.otherDamage',
    defaultLabel: 'Other / Breakage',
    icon: (p) => <Layers {...p} strokeWidth={2.2} />,
  },
];

const QUICK_QUANTITIES = [50, 100, 250, 500, 1000];

export function DamageScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const activePlantId = useAppStore((s) => s.activePlantId);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const bricksQuery = useQuery({
    queryKey: ['masters', 'bricks'],
    queryFn: managementApi.bricks,
  });

  const ledgerQuery = useQuery({
    queryKey: ['production', 'ledger', activePlantId],
    queryFn: () => productionApi.ledger(activePlantId ?? undefined),
  });

  const bricksList = useMemo(() => bricksQuery.data ?? [], [bricksQuery.data]);

  const [selectedBrickId, setSelectedBrickId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [reason, setReason] = useState<string>('DRYING_DAMAGE');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const effectiveBrickId = selectedBrickId || (bricksList.length > 0 ? bricksList[0]?.id ?? '' : '');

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
  };

  const handleSave = async () => {
    setFeedback(null);
    const qtyNum = Number(quantity);

    if (!activePlantId || !effectiveBrickId || !qtyNum || qtyNum <= 0) {
      setFeedback({
        type: 'error',
        message: t('production.validation', { defaultValue: 'Please choose a brick size and enter a valid quantity.' }),
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await productionApi.damage({
        plantId: activePlantId,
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
        message: t('sync.savedToBrickOps', { defaultValue: 'Damage record saved successfully.' }),
      });

      await Promise.all([
        qc.invalidateQueries({ queryKey: ['production', 'ledger'] }),
        qc.invalidateQueries({ queryKey: ['finished-stock'] }),
        qc.invalidateQueries({ queryKey: ['production'] }),
      ]);
    } catch {
      setFeedback({
        type: 'error',
        message: t('production.onlineOnlyDamage', { defaultValue: 'Could not record damage entry. Please check your connection and try again.' }),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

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
        {/* 2. Top Summary KPI banner */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.summaryCard}>
            <View style={s.summaryIconTile}>
              <ShieldAlert size={26} color="#DC2626" strokeWidth={2.2} />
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

        {/* 3. Damage Recording Form */}
        <MotionView delay={40} duration={260} translateY={6}>
          <View style={s.formWrapper}>
            {/* Field: Select Brick Size */}
            <Text style={s.fieldLabel}>
              {t('production.brick', { defaultValue: 'Brick Type & Size' })}
            </Text>
            {bricksQuery.isLoading ? (
              <ActivityIndicator size="small" color="#0B8F52" style={{ marginVertical: 10 }} />
            ) : (
              <View style={s.brickChipsRow}>
                {bricksList.map((b) => {
                  const isSelected = effectiveBrickId === b.id;
                  return (
                    <PressableMotion
                      key={b.id}
                      scaleOnPress={0.96}
                      style={[
                        s.brickChip,
                        isSelected ? s.brickChipSelected : s.brickChipUnselected,
                      ]}
                      onPress={() => {
                        setSelectedBrickId(b.id);
                        setFeedback(null);
                      }}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          s.brickChipName,
                          isSelected ? s.brickChipNameSelected : s.brickChipNameUnselected,
                        ]}
                      >
                        {b.name}
                      </Text>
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

            {/* Field: Damage Reason */}
            <Text style={[s.fieldLabel, { marginTop: 16 }]}>
              {t('production.reason', { defaultValue: 'Cause of Damage' })}
            </Text>
            <View style={s.reasonsGrid}>
              {DAMAGE_REASONS.map((r) => {
                const isSelected = reason === r.id;
                const IconComponent = r.icon;
                return (
                  <PressableMotion
                    key={r.id}
                    scaleOnPress={0.96}
                    style={[
                      s.reasonChip,
                      isSelected ? s.reasonChipSelected : s.reasonChipUnselected,
                    ]}
                    onPress={() => setReason(r.id)}
                    accessibilityRole="button"
                  >
                    <IconComponent
                      size={15}
                      color={isSelected ? '#DC2626' : '#64748B'}
                    />
                    <Text
                      style={[
                        s.reasonLabel,
                        isSelected ? s.reasonLabelSelected : s.reasonLabelUnselected,
                      ]}
                      numberOfLines={1}
                    >
                      {t(r.labelKey, { defaultValue: r.defaultLabel })}
                    </Text>
                  </PressableMotion>
                );
              })}
            </View>

            {/* Field: Quantity Damaged */}
            <Text style={[s.fieldLabel, { marginTop: 16 }]}>
              {t('production.quantity', { defaultValue: 'Damaged Quantity (pieces)' })}
            </Text>
            <View style={s.qtyInputRow}>
              <TextInput
                style={s.qtyInput}
                value={quantity}
                onChangeText={setQuantity}
                placeholder="0"
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
              />
              <Text style={s.qtyUnitText}>pcs</Text>
            </View>

            {/* Quick Add Steppers */}
            <View style={s.quickQtyRow}>
              {QUICK_QUANTITIES.map((amt) => (
                <PressableMotion
                  key={amt}
                  scaleOnPress={0.92}
                  style={s.quickQtyChip}
                  onPress={() => handleQuickAddQty(amt)}
                  accessibilityRole="button"
                >
                  <Text style={s.quickQtyText}>+{amt}</Text>
                </PressableMotion>
              ))}
            </View>

            {/* Field: Notes / Reason Details */}
            <Text style={[s.fieldLabel, { marginTop: 16 }]}>
              {t('production.notes', { defaultValue: 'Notes & Remarks (Optional)' })}
            </Text>
            <TextInput
              style={s.notesInput}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('production.notesPlaceholder', {
                defaultValue: 'E.g. Kiln batch unbaked or handling breakage…',
              })}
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
                <Text style={s.submitButtonText}>
                  {t('production.saveDamage', { defaultValue: 'Log Breakage / Damage' })}
                </Text>
              )}
            </PressableMotion>
          </View>
        </MotionView>

        {/* 4. Recent Damaged Bricks History */}
        <View style={s.sectionHeaderRow}>
          <Text style={s.sectionTitle}>
            {t('production.recentDamages', { defaultValue: 'Recent Breakage Logs' })}
          </Text>
          <Text style={s.countText}>
            {recentDamages.length} {recentDamages.length === 1 ? 'entry' : 'entries'}
          </Text>
        </View>

        {recentDamages.length === 0 ? (
          <View style={s.emptyHistoryCard}>
            <Layers size={32} color="#0B8F52" strokeWidth={2.2} />
            <Text style={s.emptyHistoryText}>
              {t('production.noDamages', { defaultValue: 'No breakage or damage entries recorded yet.' })}
            </Text>
          </View>
        ) : (
          recentDamages.map((item: any, idx: number) => {
            const brickName = item.brickSize?.name ?? 'Standard Brick';
            const sizeLabel = item.brickSize?.sizeLabel ? ` (${item.brickSize.sizeLabel})` : '';
            const qtyNum = Math.abs(Number(item.quantity) || 0);

            return (
              <MotionView
                key={item.id ?? idx}
                delay={60 + idx * 25}
                duration={220}
                translateY={4}
              >
                <View style={s.historyCard}>
                  <View style={s.historyCardTop}>
                    <View style={s.historyIconTile}>
                      <ShieldAlert size={20} color="#DC2626" strokeWidth={2.2} />
                    </View>

                    <View style={s.historyTitleCol}>
                      <Text style={s.historyBrickName} numberOfLines={1}>
                        {brickName}
                        {sizeLabel}
                      </Text>
                      <Text style={s.historyReason}>
                        {item.notes || 'Damaged / Defective'}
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
                      <Calendar size={12} color="#0B8F52" strokeWidth={2} />
                      <Text style={s.historyDateText}>
                        {item.createdAt ? formatDate(item.createdAt, locale) : 'Recent'}
                      </Text>
                    </View>

                    {item.createdByUser?.fullName ? (
                      <View style={s.footerItem}>
                        <User size={12} color="#64748B" strokeWidth={2} />
                        <Text style={s.historyUserText}>
                          {item.createdByUser.fullName}
                        </Text>
                      </View>
                    ) : null}
                  </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF5F5',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 16,
    marginBottom: 20,
  },
  summaryIconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  summaryCol: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#991B1B',
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 19,
    fontWeight: '800',
    color: '#7F1D1D',
    letterSpacing: -0.3,
  },
  ledgerShortcutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ledgerShortcutText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#DC2626',
  },

  /* Form Container */
  formWrapper: {
    backgroundColor: '#FFFFFF',
    marginBottom: 28,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },

  /* Brick Chips */
  brickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  brickChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brickChipSelected: {
    backgroundColor: '#E6F7EE',
    borderColor: '#0B8F52',
  },
  brickChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  brickChipName: {
    fontSize: 14,
    fontWeight: '700',
  },
  brickChipNameSelected: {
    color: '#0B8F52',
  },
  brickChipNameUnselected: {
    color: '#334155',
  },
  brickChipSize: {
    fontSize: 11,
    marginTop: 2,
  },
  brickChipSizeSelected: {
    color: '#078A45',
    fontWeight: '600',
  },
  brickChipSizeUnselected: {
    color: '#64748B',
  },

  /* Reasons Grid */
  reasonsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reasonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  reasonChipSelected: {
    backgroundColor: '#FEF2F2',
    borderColor: '#DC2626',
  },
  reasonChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  reasonLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  reasonLabelSelected: {
    color: '#DC2626',
    fontWeight: '700',
  },
  reasonLabelUnselected: {
    color: '#475569',
  },

  /* Quantity Field */
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  qtyInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyUnitText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Quick Quantity Steppers */
  quickQtyRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  quickQtyChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickQtyText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },

  /* Notes */
  notesInput: {
    minHeight: 76,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0F172A',
    textAlignVertical: 'top',
  },

  /* Feedback */
  feedbackBanner: {
    padding: 12,
    borderRadius: 10,
    marginTop: 14,
  },
  feedbackSuccess: {
    backgroundColor: '#E6F7EE',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  feedbackTextSuccess: {
    color: '#0B8F52',
  },
  feedbackTextError: {
    color: '#DC2626',
  },

  /* Submit Button */
  submitButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  /* Recent Section */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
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

  /* Empty History */
  emptyHistoryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyHistoryText: {
    fontSize: 13.5,
    color: '#64748B',
    fontWeight: '500',
    textAlign: 'center',
  },

  /* History Card */
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 10,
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
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  historyTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  historyBrickName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  historyReason: {
    fontSize: 12,
    color: '#64748B',
  },
  historyQtyPill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  historyQtyText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#DC2626',
  },
  historyCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  historyDateText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  historyUserText: {
    fontSize: 12,
    color: '#64748B',
  },
});
