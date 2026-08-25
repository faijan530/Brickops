import React, { useEffect, useMemo, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCalendarGreen,
  IconClipboardCheck,
  IconIsometricBricksStack,
  ProductionHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { readLatestDraft, saveDraft, deleteDraft } from '@/core/storage/drafts';
import { useDurableOptions } from '@/core/storage/use-durable-options';
import { enqueueOutbox } from '@/core/sync/outbox';
import { formatNumber } from '@/core/i18n';
import { managementApi, type MasterRow } from '@/modules/management/api';
import {
  productionApi,
  normalizeRecipes,
  type MaterialConsumption,
  type ProductionPayload,
  type Recipe,
} from './api';

type Draft = {
  brickSizeId: string;
  recipeId?: string | undefined;
  quantity: string;
  shift: string;
  notes: string;
  materialConsumptions: MaterialConsumption[];
};

const SHIFTS = ['Morning', 'Evening', 'Night', 'Full Day'];
const QUICK_QUANTITIES = [1000, 2500, 5000, 10000];

export function ProductionEntryScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const plantId = useAppStore((s) => s.activePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const access = useAuthAccessStore((s) => s.mode);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const brickOptions = useDurableOptions<MasterRow[]>({
    namespace: 'production:bricks',
    queryKey: ['masters', 'bricks'],
    queryFn: managementApi.bricks,
    empty: [],
  });

  const recipeOptions = useDurableOptions<Recipe[] | { items: Recipe[] }>({
    namespace: 'production:recipes',
    queryKey: ['production', 'recipes'],
    queryFn: productionApi.recipes,
    empty: [],
  });

  const materialOptions = useDurableOptions<MasterRow[]>({
    namespace: 'production:materials',
    queryKey: ['masters', 'materials'],
    queryFn: managementApi.materials,
    empty: [],
  });

  const unitOptions = useDurableOptions<MasterRow[]>({
    namespace: 'production:units',
    queryKey: ['masters', 'units'],
    queryFn: managementApi.units,
    empty: [],
  });

  const [draftId, setDraftId] = useState<string | null>(null);
  const [brickSizeId, setBrickSizeId] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [shift, setShift] = useState('Morning');
  const [notes, setNotes] = useState('');
  const [materials, setMaterials] = useState<MaterialConsumption[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);

  const recipes = useMemo(
    () =>
      normalizeRecipes(recipeOptions.data).filter(
        (r) => !brickSizeId || r.brickSizeId === brickSizeId
      ),
    [recipeOptions.data, brickSizeId]
  );

  // Auto-select first brick & default recipe if none selected
  useEffect(() => {
    if (!brickSizeId && brickOptions.data.length > 0 && brickOptions.data[0]?.id) {
      const firstBrickId = brickOptions.data[0].id;
      setBrickSizeId(firstBrickId);
      const defaultRec = normalizeRecipes(recipeOptions.data).find(
        (r) => r.brickSizeId === firstBrickId && r.isDefault
      );
      if (defaultRec) setRecipeId(defaultRec.id);
    }
  }, [brickOptions.data, recipeOptions.data, brickSizeId]);

  // Load existing draft
  useEffect(() => {
    if (!user) return;
    void readLatestDraft<Draft>(user.tenantId, user.id, 'PRODUCTION_DRAFT').then((row) => {
      if (!row) return;
      setDraftId(row.id);
      setBrickSizeId(row.payload.brickSizeId);
      setRecipeId(row.payload.recipeId ?? '');
      setQuantity(row.payload.quantity);
      setShift(row.payload.shift || 'Morning');
      setNotes(row.payload.notes);
      setMaterials(row.payload.materialConsumptions || []);
    });
  }, [user]);

  const draft: Draft = useMemo(
    () => ({
      brickSizeId,
      recipeId: recipeId || undefined,
      quantity,
      shift,
      notes,
      materialConsumptions: materials,
    }),
    [brickSizeId, recipeId, quantity, shift, notes, materials]
  );

  // Auto-save draft
  useEffect(() => {
    if (!user || !plantId || (!brickSizeId && !quantity && !notes)) return;
    const timer = setTimeout(
      () =>
        void saveDraft({
          id: draftId ?? undefined,
          tenantId: user.tenantId,
          userId: user.id,
          plantId,
          type: 'PRODUCTION_DRAFT',
          payload: draft,
        }).then((id) => setDraftId(id)),
      500
    );
    return () => clearTimeout(timer);
  }, [draft, user, plantId, draftId, brickSizeId, quantity, notes]);

  const prepare = async (): Promise<boolean> => {
    const qty = Number(quantity);
    if (!brickSizeId || !Number.isFinite(qty) || qty <= 0) {
      setFeedback({
        type: 'error',
        message: t('production.validation', { defaultValue: 'Please enter a valid production quantity.' }),
      });
      return false;
    }
    if (access !== 'OPERATIONAL') {
      setFeedback({
        type: 'info',
        message: t('production.prepareOnline', { defaultValue: 'Online connection needed to auto-calculate material formula.' }),
      });
      return false;
    }

    setIsCalculating(true);
    try {
      const result = await productionApi.calculate({
        brickSizeId,
        quantityProduced: qty,
        ...(recipeId ? { recipeId } : {}),
      });

      if (result.recipe?.id) setRecipeId(result.recipe.id);
      setMaterials(
        result.materialConsumptions.map((m) => ({
          materialId: m.materialId,
          unitId: m.unitId,
          quantityConsumed: Number(m.calculatedQuantity),
          calculatedQuantity: Number(m.calculatedQuantity),
        }))
      );
      setFeedback({
        type: 'success',
        message: t('production.materialsPrepared', { defaultValue: 'Raw material consumptions calculated successfully.' }),
      });
      return true;
    } catch {
      setFeedback({
        type: 'error',
        message: t('production.prepareOnline', { defaultValue: 'Could not calculate materials. Check formula or connection.' }),
      });
      return false;
    } finally {
      setIsCalculating(false);
    }
  };

  const handleQuickAddQty = (amt: number) => {
    const curr = parseInt(quantity, 10) || 0;
    const nextVal = String(curr + amt);
    setQuantity(nextVal);
    setMaterials([]);
  };

  const repeat = async () => {
    if (!user) return;
    const row = await readLatestDraft<Draft>(user.tenantId, user.id, 'PRODUCTION_LAST');
    if (row) {
      setBrickSizeId(row.payload.brickSizeId);
      setRecipeId(row.payload.recipeId ?? '');
      setShift(row.payload.shift || 'Morning');
      setMaterials(row.payload.materialConsumptions || []);
      setFeedback({
        type: 'info',
        message: t('production.lastLoaded', { defaultValue: 'Loaded configuration from last production batch.' }),
      });
    }
  };

  const submit = async () => {
    if (!user || !plantId) return;
    setBusy(true);
    setFeedback(null);

    let ready = materials.length > 0;
    if (!ready && access === 'OPERATIONAL') {
      ready = await prepare();
    }

    const qty = Number(quantity);
    if (!brickSizeId || !Number.isFinite(qty) || qty <= 0) {
      setFeedback({
        type: 'error',
        message: t('production.validation', { defaultValue: 'Please select a brick size and enter quantity.' }),
      });
      setBusy(false);
      return;
    }

    const recipe = recipes.find((r) => r.id === recipeId);
    const key = Crypto.randomUUID();
    const payload: ProductionPayload = {
      plantId,
      brickSizeId,
      productionDate: new Date().toISOString(),
      quantityProduced: qty,
      idempotencyKey: key,
      materialConsumptions: materials,
      ...(shift.trim() ? { shift: shift.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(recipe
        ? {
            recipeId: recipe.id,
            recipeName: recipe.name,
            recipeVersion: recipe.version,
          }
        : {}),
    };

    try {
      if (access === 'OFFLINE_LAST_VERIFIED') {
        await enqueueOutbox({
          clientMutationId: key,
          operation: 'PRODUCTION_CREATE',
          tenantId: user.tenantId,
          userId: user.id,
          plantId,
          payload,
          aggregateKey: `production:${plantId}`,
        });
        setFeedback({
          type: 'success',
          message: t('sync.savedOnPhone', { defaultValue: 'Batch saved offline. Will sync when online.' }),
        });
      } else {
        await productionApi.create(payload);
        setFeedback({
          type: 'success',
          message: t('sync.savedToBrickOps', { defaultValue: 'Production batch recorded successfully!' }),
        });
        await Promise.all([
          qc.invalidateQueries({ queryKey: ['production'] }),
          qc.invalidateQueries({ queryKey: ['finished-stock'] }),
          qc.invalidateQueries({ queryKey: ['inventory'] }),
        ]);
      }

      if (draftId) await deleteDraft(draftId);
      await saveDraft({
        tenantId: user.tenantId,
        userId: user.id,
        plantId,
        type: 'PRODUCTION_LAST',
        payload: {
          ...draft,
          quantity: '',
          notes: '',
          materialConsumptions: materials,
        },
      });

      setDraftId(null);
      setQuantity('');
      setNotes('');
      setMaterials([]);
    } catch {
      setFeedback({
        type: 'error',
        message: t('production.saveFailed', { defaultValue: 'Failed to record production batch.' }),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={s.screenSafeArea} contentStyle={s.screenContent}>
      {/* 1. Reusable Mint Screen Header */}
      <BrickScreenHeader
        title={t('production.record', { defaultValue: 'Record production' })}
        subtitle={t('production.recordDesc', {
          defaultValue: 'Log daily brick production\nand auto-calculate materials',
        })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={false}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {/* 2. Top Action Bar: Repeat Last Batch */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.topActionBar}>
            <View style={s.topActionLeft}>
              <IconIsometricBricksStack size={22} color="#078A45" />
              <Text style={s.topActionTitle}>
                {t('production.newBatch', { defaultValue: 'New Production Batch' })}
              </Text>
            </View>
            <PressableMotion
              scaleOnPress={0.94}
              style={s.useLastBtn}
              onPress={() => void repeat()}
              accessibilityRole="button"
              accessibilityLabel="Use last production setup"
            >
              <Text style={s.useLastBtnText}>
                ⏱️ {t('production.useLast', { defaultValue: 'Repeat Last' })}
              </Text>
            </PressableMotion>
          </View>
        </MotionView>

        {/* 3. Form Container */}
        <MotionView delay={40} duration={260} translateY={6}>
          <View style={s.formContainer}>
            {/* Field: Brick Size Selection */}
            <Text style={s.fieldLabel}>
              {t('production.brick', { defaultValue: 'Brick Type & Size' })}
            </Text>
            <View style={s.brickChipsRow}>
              {brickOptions.data.map((b) => {
                const isSelected = brickSizeId === b.id;
                return (
                  <PressableMotion
                    key={b.id}
                    scaleOnPress={0.96}
                    style={[
                      s.brickChip,
                      isSelected ? s.brickChipSelected : s.brickChipUnselected,
                    ]}
                    onPress={() => {
                      setBrickSizeId(b.id);
                      setRecipeId('');
                      setMaterials([]);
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

            {/* Field: Recipe Selection */}
            {recipes.length > 0 ? (
              <>
                <Text style={[s.fieldLabel, { marginTop: 16 }]}>
                  {t('production.recipe', { defaultValue: 'Recipe / Formula' })}
                </Text>
                <View style={s.recipeChipsRow}>
                  {recipes.map((r) => {
                    const isSelected = recipeId === r.id;
                    return (
                      <PressableMotion
                        key={r.id}
                        scaleOnPress={0.96}
                        style={[
                          s.recipeChip,
                          isSelected ? s.recipeChipSelected : s.recipeChipUnselected,
                        ]}
                        onPress={() => {
                          setRecipeId(r.id);
                          setMaterials([]);
                        }}
                        accessibilityRole="button"
                      >
                        <Text
                          style={[
                            s.recipeChipName,
                            isSelected ? s.recipeChipNameSelected : s.recipeChipNameUnselected,
                          ]}
                        >
                          {r.name}
                        </Text>
                        <Text
                          style={[
                            s.recipeChipVersion,
                            isSelected ? s.recipeChipVersionSelected : s.recipeChipVersionUnselected,
                          ]}
                        >
                          v{r.version} {r.isDefault ? '★' : ''}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>
              </>
            ) : null}

            {/* Field: Quantity Produced */}
            <Text style={[s.fieldLabel, { marginTop: 16 }]}>
              {t('production.quantity', { defaultValue: 'Produced Quantity (pieces)' })}
            </Text>
            <View style={s.qtyInputRow}>
              <TextInput
                style={s.qtyInput}
                value={quantity}
                onChangeText={(v) => {
                  setQuantity(v);
                  setMaterials([]);
                }}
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
                  <Text style={s.quickQtyText}>+{formatNumber(amt, locale)}</Text>
                </PressableMotion>
              ))}
            </View>

            {/* Field: Shift Selector */}
            <Text style={[s.fieldLabel, { marginTop: 16 }]}>
              {t('production.shift', { defaultValue: 'Working Shift' })}
            </Text>
            <View style={s.shiftsRow}>
              {SHIFTS.map((sh) => {
                const isSelected = shift === sh;
                return (
                  <PressableMotion
                    key={sh}
                    scaleOnPress={0.95}
                    style={[
                      s.shiftChip,
                      isSelected ? s.shiftChipSelected : s.shiftChipUnselected,
                    ]}
                    onPress={() => setShift(sh)}
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        s.shiftChipText,
                        isSelected ? s.shiftChipTextSelected : s.shiftChipTextUnselected,
                      ]}
                    >
                      {sh}
                    </Text>
                  </PressableMotion>
                );
              })}
            </View>

            {/* Auto-Calculated Material Consumption Card */}
            {materials.length > 0 ? (
              <View style={s.materialsCard}>
                <View style={s.materialsHeaderRow}>
                  <View style={s.materialsHeaderLeft}>
                    <IconClipboardCheck size={18} color="#0B8F52" />
                    <Text style={s.materialsTitle}>
                      {t('production.materials', { defaultValue: 'Calculated Material Deduction' })}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void prepare()}
                    disabled={isCalculating}
                  >
                    <Text style={s.recalculateText}>
                      {isCalculating ? 'Calculating…' : '⚡ Re-calculate'}
                    </Text>
                  </Pressable>
                </View>

                <View style={s.materialsList}>
                  {materials.map((m) => {
                    const matObj = materialOptions.data.find((x) => x.id === m.materialId);
                    const matName = matObj?.name ?? m.materialId.slice(0, 8);
                    const unitObj = unitOptions.data.find((x) => x.id === m.unitId);
                    const unitLabel = unitObj?.code || unitObj?.name || '';

                    return (
                      <View key={m.materialId} style={s.materialRow}>
                        <Text style={s.materialName} numberOfLines={1}>
                          • {matName}
                        </Text>
                        <Text style={s.materialQuantity}>
                          {formatNumber(m.quantityConsumed, locale)} {unitLabel}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : quantity && Number(quantity) > 0 ? (
              <PressableMotion
                scaleOnPress={0.97}
                style={s.calculateBtn}
                onPress={() => void prepare()}
                disabled={isCalculating}
                accessibilityRole="button"
              >
                {isCalculating ? (
                  <ActivityIndicator size="small" color="#0B8F52" />
                ) : (
                  <Text style={s.calculateBtnText}>
                    ⚡ {t('production.calculateMaterials', { defaultValue: 'Preview Raw Material Consumption' })}
                  </Text>
                )}
              </PressableMotion>
            ) : null}

            {/* Field: Notes */}
            <Text style={[s.fieldLabel, { marginTop: 16 }]}>
              {t('production.notes', { defaultValue: 'Notes & Kiln Details (Optional)' })}
            </Text>
            <TextInput
              style={s.notesInput}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('production.notesBatchPlaceholder', {
                defaultValue: 'E.g. Chamber #2, clay mix batch A…',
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
                    : feedback.type === 'error'
                    ? s.feedbackError
                    : s.feedbackInfo,
                ]}
              >
                <Text
                  style={[
                    s.feedbackText,
                    feedback.type === 'success'
                      ? s.feedbackTextSuccess
                      : feedback.type === 'error'
                      ? s.feedbackTextError
                      : s.feedbackTextInfo,
                  ]}
                >
                  {feedback.message}
                </Text>
              </View>
            ) : null}

            {/* Primary Action Button */}
            <PressableMotion
              scaleOnPress={0.97}
              style={[s.submitButton, busy && s.submitButtonDisabled]}
              onPress={() => void submit()}
              disabled={busy}
              accessibilityRole="button"
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={s.submitButtonText}>
                  {t('production.save', { defaultValue: 'Record Production Batch' })}
                </Text>
              )}
            </PressableMotion>
          </View>
        </MotionView>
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

  /* Top Action Bar */
  topActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 20,
  },
  topActionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topActionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  useLastBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E6F7EE',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  useLastBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#078A45',
  },

  /* Form */
  formContainer: {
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

  /* Recipe Chips */
  recipeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recipeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  recipeChipSelected: {
    backgroundColor: '#E6F7EE',
    borderColor: '#0B8F52',
  },
  recipeChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  recipeChipName: {
    fontSize: 13,
    fontWeight: '600',
  },
  recipeChipNameSelected: {
    color: '#0B8F52',
    fontWeight: '700',
  },
  recipeChipNameUnselected: {
    color: '#475569',
  },
  recipeChipVersion: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  recipeChipVersionSelected: {
    color: '#078A45',
  },
  recipeChipVersionUnselected: {
    color: '#94A3B8',
  },

  /* Quantity Field */
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  qtyInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  qtyUnitText: {
    fontSize: 14,
    fontWeight: '700',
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

  /* Shift Selector */
  shiftsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shiftChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftChipSelected: {
    backgroundColor: '#E6F7EE',
    borderColor: '#0B8F52',
  },
  shiftChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  shiftChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  shiftChipTextSelected: {
    color: '#0B8F52',
    fontWeight: '700',
  },
  shiftChipTextUnselected: {
    color: '#64748B',
  },

  /* Materials Card */
  materialsCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginTop: 16,
  },
  materialsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  materialsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  materialsTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  recalculateText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0B8F52',
  },
  materialsList: {
    gap: 8,
  },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  materialName: {
    fontSize: 13.5,
    color: '#334155',
    fontWeight: '500',
    flex: 1,
  },
  materialQuantity: {
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '700',
  },

  /* Calculate Button */
  calculateBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E6F7EE',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  calculateBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0B8F52',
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
  feedbackInfo: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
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
  feedbackTextInfo: {
    color: '#2563EB',
  },

  /* Submit Button */
  submitButton: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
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
});
