import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCementSack,
  IconCheckCircleGreen,
  IconClipboardCheck,
  IconClose,
  IconIsometricBricksStack,
  IconPlus,
  IconSandHeap,
  IconStackedBricks,
  IconTrash,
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

  // Manual material add modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedAddMaterialId, setSelectedAddMaterialId] = useState('');
  const [addMaterialQty, setAddMaterialQty] = useState('');
  const [addMaterialError, setAddMaterialError] = useState<string | null>(null);

  const activeRecipes = useMemo(
    () =>
      normalizeRecipes(recipeOptions.data).filter(
        (r) => !brickSizeId || r.brickSizeId === brickSizeId
      ),
    [recipeOptions.data, brickSizeId]
  );

  const activeMaterials = useMemo(
    () => (materialOptions.data ?? []).filter((m) => m.status !== 'INACTIVE'),
    [materialOptions.data]
  );

  // Check if any material is currently overridden
  const hasOverrides = useMemo(() => {
    return materials.some((m) => {
      if (typeof m.calculatedQuantity === 'number') {
        return Math.abs(m.quantityConsumed - m.calculatedQuantity) > 0.001 || !!m.isOverridden;
      }
      return !!m.isOverridden;
    });
  }, [materials]);

  // Auto-select first brick & default recipe if none selected
  useEffect(() => {
    if (!brickSizeId && brickOptions.data.length > 0 && brickOptions.data[0]?.id) {
      const firstBrickId = brickOptions.data[0].id;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBrickSizeId(firstBrickId);
      const defaultRec = normalizeRecipes(recipeOptions.data).find(
        (r) => r.brickSizeId === firstBrickId && r.isDefault
      );
      if (defaultRec) setRecipeId(defaultRec.id);
    }
  }, [brickOptions.data, recipeOptions.data, brickSizeId]);

  // When brickSizeId changes, auto-select its default recipe
  const handleSelectBrick = (bId: string) => {
    setBrickSizeId(bId);
    const defaultRec = normalizeRecipes(recipeOptions.data).find(
      (r) => r.brickSizeId === bId && r.isDefault
    ) ?? normalizeRecipes(recipeOptions.data).find((r) => r.brickSizeId === bId);
    setRecipeId(defaultRec ? defaultRec.id : '');
  };

  // Load existing draft on initial mount
  useEffect(() => {
    if (!user) return;
    void readLatestDraft<Draft>(user.tenantId, user.id, 'PRODUCTION_DRAFT').then((row) => {
      if (!row) return;
      setDraftId(row.id);
      setBrickSizeId(row.payload.brickSizeId);
      setRecipeId(row.payload.recipeId ?? '');
      setQuantity(row.payload.quantity);
      setShift(row.payload.shift || 'Morning');
      setNotes(row.payload.notes || '');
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

  // Auto-save draft debounce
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

  // Live Auto-Calculation whenever brickSizeId, recipeId, or quantity changes
  const materialsRef = useRef(materials);
  useEffect(() => {
    materialsRef.current = materials;
  }, [materials]);

  useEffect(() => {
    const qty = Number(quantity);
    if (!brickSizeId || !Number.isFinite(qty) || qty <= 0) {
      // If quantity is cleared or 0, only keep manually added materials without calculatedQuantity
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMaterials((prev) => prev.filter((m) => typeof m.calculatedQuantity !== 'number'));
      return;
    }

    let isCancelled = false;
    const calcTimer = setTimeout(async () => {
      const selectedRecipe =
        activeRecipes.find((r) => r.id === recipeId) ??
        activeRecipes.find((r) => r.isDefault) ??
        activeRecipes[0];

      // 1. Calculate local formula baseline
      let recipeCalculations: { materialId: string; unitId: string; calculatedQuantity: number }[] = [];
      if (selectedRecipe && selectedRecipe.materials?.length) {
        recipeCalculations = selectedRecipe.materials.map((m) => ({
          materialId: m.materialId,
          unitId: m.unitId,
          calculatedQuantity: parseFloat((Number(m.consumptionPerUnit) * qty).toFixed(3)),
        }));
      }

      // If online, also attempt API calculation for exact server sync
      if (access === 'OPERATIONAL') {
        setIsCalculating(true);
        try {
          const res = await productionApi.calculate({
            brickSizeId,
            quantityProduced: qty,
            ...(selectedRecipe ? { recipeId: selectedRecipe.id } : {}),
          });
          if (!isCancelled && res.materialConsumptions?.length) {
            recipeCalculations = res.materialConsumptions.map((m) => ({
              materialId: m.materialId,
              unitId: m.unitId,
              calculatedQuantity: Number(m.calculatedQuantity),
            }));
          }
        } catch {
          // Fallback to local formula silently
        } finally {
          if (!isCancelled) setIsCalculating(false);
        }
      }

      if (isCancelled) return;

      // 2. Merge calculated recipe items with current materials, preserving user overrides
      const prevMaterials = materialsRef.current;
      const prevMap = new Map(prevMaterials.map((m) => [m.materialId, m]));

      // Build updated list from recipe calculations
      const updatedRecipeList: MaterialConsumption[] = recipeCalculations.map((calcItem) => {
        const existing = prevMap.get(calcItem.materialId);
        if (existing) {
          // If user previously modified this row
          const wasOverridden =
            existing.isOverridden ||
            (typeof existing.calculatedQuantity === 'number' &&
              Math.abs(existing.quantityConsumed - existing.calculatedQuantity) > 0.001);

          if (wasOverridden) {
            return {
              materialId: calcItem.materialId,
              unitId: calcItem.unitId,
              quantityConsumed: existing.quantityConsumed,
              calculatedQuantity: calcItem.calculatedQuantity,
              isOverridden: true,
              overrideReason: existing.overrideReason,
            };
          }
        }

        return {
          materialId: calcItem.materialId,
          unitId: calcItem.unitId,
          quantityConsumed: calcItem.calculatedQuantity,
          calculatedQuantity: calcItem.calculatedQuantity,
          isOverridden: false,
          overrideReason: undefined,
        };
      });

      // Keep any manual materials (materials that are NOT part of the recipe)
      const recipeMatIdSet = new Set(recipeCalculations.map((c) => c.materialId));
      const manualMaterials = prevMaterials.filter(
        (m) => typeof m.calculatedQuantity !== 'number' && !recipeMatIdSet.has(m.materialId)
      );

      setMaterials([...updatedRecipeList, ...manualMaterials]);
    }, 280);

    return () => {
      isCancelled = true;
      clearTimeout(calcTimer);
    };
  }, [brickSizeId, recipeId, quantity, activeRecipes, access]);

  // Quick Quantity Addition
  const handleQuickAddQty = (amt: number) => {
    const curr = parseInt(quantity, 10) || 0;
    const nextVal = String(curr + amt);
    setQuantity(nextVal);
  };

  // Repeat Last Batch Setup
  const repeat = async () => {
    if (!user) return;
    const row = await readLatestDraft<Draft>(user.tenantId, user.id, 'PRODUCTION_LAST');
    if (row) {
      setBrickSizeId(row.payload.brickSizeId);
      setRecipeId(row.payload.recipeId ?? '');
      setShift(row.payload.shift || 'Morning');
      setQuantity(row.payload.quantity || '');
      setMaterials(row.payload.materialConsumptions || []);
      setFeedback({
        type: 'info',
        message: t('production.lastLoaded', { defaultValue: 'Loaded configuration from last production batch.' }),
      });
    }
  };

  // Update consumed quantity for a specific row (Handles Override)
  const handleUpdateMaterialQty = (materialId: string, valStr: string) => {
    const parsed = parseFloat(valStr);
    const newQty = Number.isFinite(parsed) ? parsed : 0;

    setMaterials((prev) =>
      prev.map((m) => {
        if (m.materialId !== materialId) return m;

        const isCalc = typeof m.calculatedQuantity === 'number';
        const isOverridden = isCalc ? Math.abs(newQty - (m.calculatedQuantity ?? 0)) > 0.001 : false;

        return {
          ...m,
          quantityConsumed: newQty,
          isOverridden,
          overrideReason: isOverridden ? m.overrideReason : undefined,
        };
      })
    );
  };

  // Update override reason for a specific row
  const handleUpdateOverrideReason = (materialId: string, reason: string) => {
    setMaterials((prev) =>
      prev.map((m) => (m.materialId === materialId ? { ...m, overrideReason: reason } : m))
    );
  };

  // Reset a specific material back to its formula calculated quantity
  const handleResetRowOverride = (materialId: string) => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (m.materialId !== materialId) return m;
        const baseCalc = m.calculatedQuantity ?? m.quantityConsumed;
        return {
          ...m,
          quantityConsumed: baseCalc,
          isOverridden: false,
          overrideReason: undefined,
        };
      })
    );
  };

  // Reset all overrides across all rows
  const handleResetAllOverrides = () => {
    setMaterials((prev) =>
      prev.map((m) => {
        if (typeof m.calculatedQuantity === 'number') {
          return {
            ...m,
            quantityConsumed: m.calculatedQuantity,
            isOverridden: false,
            overrideReason: undefined,
          };
        }
        return m;
      })
    );
  };

  // Remove a material from the list
  const handleRemoveMaterial = (materialId: string) => {
    setMaterials((prev) => prev.filter((m) => m.materialId !== materialId));
  };

  // Add a new manual material
  const handleAddManualMaterial = () => {
    if (!selectedAddMaterialId) {
      setAddMaterialError('Please select a material.');
      return;
    }
    const parsedQty = parseFloat(addMaterialQty);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setAddMaterialError('Enter a valid consumption quantity.');
      return;
    }

    const mat = activeMaterials.find((m) => m.id === selectedAddMaterialId);
    if (!mat) {
      setAddMaterialError('Selected material not found.');
      return;
    }

    const unitId = mat.unitId || mat.unit?.id || unitOptions.data[0]?.id;
    if (!unitId) {
      setAddMaterialError('Material unit is required.');
      return;
    }

    // Check if already in materials list
    if (materials.some((m) => m.materialId === selectedAddMaterialId)) {
      setMaterials((prev) =>
        prev.map((m) =>
          m.materialId === selectedAddMaterialId
            ? { ...m, quantityConsumed: parsedQty }
            : m
        )
      );
    } else {
      setMaterials((prev) => [
        ...prev,
        {
          materialId: mat.id,
          unitId,
          quantityConsumed: parsedQty,
        },
      ]);
    }

    setShowAddModal(false);
    setSelectedAddMaterialId('');
    setAddMaterialQty('');
    setAddMaterialError(null);
  };

  // Material icon helper
  const getMaterialIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('cement')) {
      return <IconCementSack size={20} color="#0B8F52" />;
    }
    if (lower.includes('sand') || lower.includes('ash') || lower.includes('dust') || lower.includes('clay')) {
      return <IconSandHeap size={20} color="#0B8F52" />;
    }
    return <IconStackedBricks size={20} color="#0B8F52" />;
  };

  // Submit production entry
  const submit = async () => {
    if (!user || !plantId) return;
    setBusy(true);
    setFeedback(null);

    const qty = Number(quantity);
    if (!brickSizeId || !Number.isFinite(qty) || qty <= 0) {
      setFeedback({
        type: 'error',
        message: t('production.validation', { defaultValue: 'Please select a brick size and enter produced quantity.' }),
      });
      setBusy(false);
      return;
    }

    if (materials.length === 0) {
      setFeedback({
        type: 'error',
        message: t('production.noMaterials', { defaultValue: 'At least one material consumption entry is required.' }),
      });
      setBusy(false);
      return;
    }

    // Validate override reasons
    for (const m of materials) {
      const isOverridden =
        m.isOverridden ||
        (typeof m.calculatedQuantity === 'number' &&
          Math.abs(m.quantityConsumed - m.calculatedQuantity) > 0.001);

      if (isOverridden) {
        if (!m.overrideReason || m.overrideReason.trim().length < 3) {
          const matObj = materialOptions.data.find((x) => x.id === m.materialId);
          setFeedback({
            type: 'error',
            message: `Please enter an override reason (min 3 chars) for "${matObj?.name ?? 'overridden material'}".`,
          });
          setBusy(false);
          return;
        }
      }
    }

    const recipe = activeRecipes.find((r) => r.id === recipeId);
    const key = Crypto.randomUUID();
    const payload: ProductionPayload = {
      plantId,
      brickSizeId,
      productionDate: new Date().toISOString(),
      quantityProduced: qty,
      idempotencyKey: key,
      materialConsumptions: materials.map((m) => {
        const isOverridden =
          typeof m.calculatedQuantity === 'number'
            ? Math.abs(m.quantityConsumed - m.calculatedQuantity) > 0.001
            : !!m.isOverridden;

        return {
          materialId: m.materialId,
          unitId: m.unitId,
          quantityConsumed: m.quantityConsumed,
          calculatedQuantity: typeof m.calculatedQuantity === 'number' ? m.calculatedQuantity : undefined,
          isOverridden: isOverridden ? true : undefined,
          overrideReason: isOverridden ? m.overrideReason?.trim() : undefined,
        };
      }),
      shift: shift.trim() || undefined,
      notes: notes.trim() || undefined,
      recipeId: recipe?.id || undefined,
      recipeName: recipe?.name || undefined,
      recipeVersion: recipe?.version || undefined,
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
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to record production batch.';
      setFeedback({
        type: 'error',
        message: errMsg,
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
                    onPress={() => handleSelectBrick(b.id)}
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
            {activeRecipes.length > 0 ? (
              <>
                <Text style={[s.fieldLabel, { marginTop: 16 }]}>
                  {t('production.recipe', { defaultValue: 'Recipe / Formula' })}
                </Text>
                <View style={s.recipeChipsRow}>
                  {activeRecipes.map((r) => {
                    const isSelected = recipeId === r.id;
                    return (
                      <PressableMotion
                        key={r.id}
                        scaleOnPress={0.96}
                        style={[
                          s.recipeChip,
                          isSelected ? s.recipeChipSelected : s.recipeChipUnselected,
                        ]}
                        onPress={() => setRecipeId(r.id)}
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

            {/* 4. DIRECT LIVE MATERIAL CONSUMPTION SECTION (No Preview Button!) */}
            <View style={s.consumptionSection}>
              {/* Section Header */}
              <View style={s.consumptionHeaderRow}>
                <View style={s.consumptionHeaderLeft}>
                  <IconClipboardCheck size={20} color="#0B8F52" />
                  <Text style={s.consumptionSectionTitle}>
                    {t('production.materialConsumption', { defaultValue: 'Material Consumption' })}
                  </Text>
                  {materials.length > 0 ? (
                    <View style={s.matCountBadge}>
                      <Text style={s.matCountBadgeText}>{materials.length}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={s.consumptionHeaderActions}>
                  {hasOverrides ? (
                    <PressableMotion
                      scaleOnPress={0.94}
                      style={s.resetAllBtn}
                      onPress={handleResetAllOverrides}
                    >
                      <Text style={s.resetAllBtnText}>Reset Overrides</Text>
                    </PressableMotion>
                  ) : null}

                  <PressableMotion
                    scaleOnPress={0.94}
                    style={s.addMaterialBtn}
                    onPress={() => {
                      setSelectedAddMaterialId(activeMaterials[0]?.id ?? '');
                      setAddMaterialQty('');
                      setAddMaterialError(null);
                      setShowAddModal(true);
                    }}
                    accessibilityRole="button"
                  >
                    <IconPlus size={14} color="#078A45" />
                    <Text style={s.addMaterialBtnText}>
                      {t('production.addMaterial', { defaultValue: 'Add Material' })}
                    </Text>
                  </PressableMotion>
                </View>
              </View>

              {/* Live Loading Indicator */}
              {isCalculating ? (
                <View style={s.calcIndicatorRow}>
                  <ActivityIndicator size="small" color="#0B8F52" />
                  <Text style={s.calcIndicatorText}>Recalculating recipe formulas…</Text>
                </View>
              ) : null}

              {/* Material Items List */}
              {materials.length > 0 ? (
                <View style={s.materialsListContainer}>
                  {materials.map((m) => {
                    const matObj = materialOptions.data.find((x) => x.id === m.materialId);
                    const matName = matObj?.name ?? m.materialId.slice(0, 8);
                    const unitObj = unitOptions.data.find((x) => x.id === m.unitId);
                    const unitCode = unitObj?.code || unitObj?.name || 'unit';

                    const hasFormula = typeof m.calculatedQuantity === 'number';
                    const diff = hasFormula ? m.quantityConsumed - (m.calculatedQuantity ?? 0) : 0;
                    const isOverridden = hasFormula
                      ? Math.abs(diff) > 0.001 || !!m.isOverridden
                      : false;

                    return (
                      <View
                        key={m.materialId}
                        style={[
                          s.materialCard,
                          isOverridden && s.materialCardOverridden,
                        ]}
                      >
                        {/* Top Row: Icon + Name + Unit + Delete */}
                        <View style={s.materialCardTopRow}>
                          <View style={s.materialIconTile}>
                            {getMaterialIcon(matName)}
                          </View>

                          <View style={s.materialTitleCol}>
                            <Text style={s.materialCardName} numberOfLines={1}>
                              {matName}
                            </Text>
                            <Text style={s.materialUnitLabel}>Unit: {unitCode}</Text>
                          </View>

                          {/* Consumed Quantity Input */}
                          <View style={s.materialQtyInputWrap}>
                            <TextInput
                              style={[
                                s.materialQtyInput,
                                isOverridden && s.materialQtyInputOverridden,
                              ]}
                              value={String(m.quantityConsumed)}
                              onChangeText={(v) => handleUpdateMaterialQty(m.materialId, v)}
                              keyboardType="decimal-pad"
                              selectTextOnFocus
                            />
                            <Text style={s.materialQtyInputUnit}>{unitCode}</Text>
                          </View>

                          {/* Delete Material Button */}
                          <Pressable
                            style={s.deleteMaterialBtn}
                            onPress={() => handleRemoveMaterial(m.materialId)}
                            hitSlop={8}
                          >
                            <IconTrash size={16} color="#94A3B8" />
                          </Pressable>
                        </View>

                        {/* Status & Override Details */}
                        {hasFormula ? (
                          isOverridden ? (
                            <View style={s.overrideBox}>
                              <View style={s.overrideHeaderRow}>
                                <View style={s.overrideBadge}>
                                  <Text style={s.overrideBadgeText}>⚠️ Overridden</Text>
                                </View>
                                <Text style={s.overrideDiffText}>
                                  Calculated: {m.calculatedQuantity} → Final: {m.quantityConsumed} (
                                  {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} {unitCode})
                                </Text>
                                <Pressable
                                  onPress={() => handleResetRowOverride(m.materialId)}
                                  hitSlop={6}
                                >
                                  <Text style={s.resetRowBtnText}>↺ Reset</Text>
                                </Pressable>
                              </View>

                              {/* Override Reason Field */}
                              <View style={s.reasonInputContainer}>
                                <Text style={s.reasonLabel}>
                                  Reason for override <Text style={{ color: '#DC2626' }}>*</Text>
                                </Text>
                                <TextInput
                                  style={s.reasonInput}
                                  value={m.overrideReason || ''}
                                  onChangeText={(r) => handleUpdateOverrideReason(m.materialId, r)}
                                  placeholder="e.g. Moisture variance in fly ash, batch adjustment..."
                                  placeholderTextColor="#94A3B8"
                                />
                              </View>
                            </View>
                          ) : (
                            <View style={s.autoCalcTag}>
                              <IconCheckCircleGreen size={13} color="#0B8F52" />
                              <Text style={s.autoCalcTagText}>
                                Auto-calculated: {m.calculatedQuantity} {unitCode} (from recipe formula)
                              </Text>
                            </View>
                          )
                        ) : (
                          <View style={s.manualTag}>
                            <Text style={s.manualTagText}>➕ Manually Added</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : (
                /* Empty Prompt State when quantity is 0 or no materials */
                <View style={s.emptyMaterialsBox}>
                  <Text style={s.emptyMaterialsTitle}>
                    {Number(quantity) > 0
                      ? 'No recipe materials linked to this brick size.'
                      : 'Enter production quantity above to calculate raw materials.'}
                  </Text>
                  <Text style={s.emptyMaterialsSubtitle}>
                    You can also tap &quot;+ Add Material&quot; to manually add materials to this batch.
                  </Text>
                </View>
              )}
            </View>

            {/* Field: Notes */}
            <Text style={[s.fieldLabel, { marginTop: 20 }]}>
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

      {/* 5. ADD MATERIAL MODAL */}
      <Modal
        visible={showAddModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modalSheet}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Add Raw Material</Text>
              <Pressable onPress={() => setShowAddModal(false)} hitSlop={8}>
                <IconClose size={20} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
              {/* Select Material */}
              <Text style={s.modalFieldLabel}>Select Material *</Text>
              <View style={s.modalChipsRow}>
                {activeMaterials.map((mat) => {
                  const isSelected = selectedAddMaterialId === mat.id;
                  const unit = unitOptions.data.find((u) => u.id === (mat.unitId || mat.unit?.id));
                  return (
                    <Pressable
                      key={mat.id}
                      style={[
                        s.modalChip,
                        isSelected ? s.modalChipSelected : s.modalChipUnselected,
                      ]}
                      onPress={() => setSelectedAddMaterialId(mat.id)}
                    >
                      <Text
                        style={[
                          s.modalChipText,
                          isSelected ? s.modalChipTextSelected : s.modalChipTextUnselected,
                        ]}
                      >
                        {mat.name} {unit?.code ? `(${unit.code})` : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Quantity Input */}
              <Text style={[s.modalFieldLabel, { marginTop: 16 }]}>
                Consumption Quantity *
              </Text>
              <View style={s.modalQtyRow}>
                <TextInput
                  style={s.modalQtyInput}
                  value={addMaterialQty}
                  onChangeText={setAddMaterialQty}
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                  autoFocus
                />
                <Text style={s.modalUnitLabel}>
                  {(() => {
                    const mat = activeMaterials.find((m) => m.id === selectedAddMaterialId);
                    const unit = unitOptions.data.find((u) => u.id === (mat?.unitId || mat?.unit?.id));
                    return unit?.code || unit?.name || 'unit';
                  })()}
                </Text>
              </View>

              {addMaterialError ? (
                <Text style={s.modalErrorText}>{addMaterialError}</Text>
              ) : null}
            </ScrollView>

            <View style={s.modalActionsRow}>
              <Pressable
                style={s.modalCancelBtn}
                onPress={() => setShowAddModal(false)}
              >
                <Text style={s.modalCancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={s.modalAddBtn}
                onPress={handleAddManualMaterial}
              >
                <Text style={s.modalAddBtnText}>Add to Batch</Text>
              </Pressable>
            </View>
          </View>
        </View>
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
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
  },
  recipeChipNameUnselected: {
    color: '#475569',
  },
  recipeChipVersion: {
    fontSize: 11,
    fontWeight: '700',
  },
  recipeChipVersionSelected: {
    color: '#078A45',
  },
  recipeChipVersionUnselected: {
    color: '#94A3B8',
  },

  /* Quantity Produced Input */
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    height: 52,
  },
  qtyInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyUnitText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
    marginLeft: 8,
  },
  quickQtyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },

  /* Shifts */
  shiftsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  shiftChip: {
    flex: 1,
    minWidth: 70,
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

  /* 4. MATERIAL CONSUMPTION SECTION */
  consumptionSection: {
    marginTop: 22,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  consumptionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  consumptionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  consumptionSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  matCountBadge: {
    backgroundColor: '#E6F7EE',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 8,
  },
  matCountBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#078A45',
  },
  consumptionHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetAllBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  resetAllBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  addMaterialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#E6F7EE',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  addMaterialBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#078A45',
  },
  calcIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    marginBottom: 8,
  },
  calcIndicatorText: {
    fontSize: 12,
    color: '#0B8F52',
    fontWeight: '500',
  },

  /* Material Cards List */
  materialsListContainer: {
    gap: 10,
  },
  materialCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  materialCardOverridden: {
    borderColor: '#FCD34D',
    backgroundColor: '#FFFDF5',
  },
  materialCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  materialIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialTitleCol: {
    flex: 1,
  },
  materialCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  materialUnitLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  materialQtyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    height: 38,
    minWidth: 110,
  },
  materialQtyInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'right',
    paddingVertical: 0,
  },
  materialQtyInputOverridden: {
    color: '#B45309',
  },
  materialQtyInputUnit: {
    fontSize: 11,
    color: '#64748B',
    marginLeft: 4,
    fontWeight: '500',
  },
  deleteMaterialBtn: {
    padding: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Auto-Calc Tag */
  autoCalcTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  autoCalcTagText: {
    fontSize: 11.5,
    color: '#0B8F52',
    fontWeight: '500',
  },
  manualTag: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  manualTagText: {
    fontSize: 11.5,
    color: '#2563EB',
    fontWeight: '600',
  },

  /* Override Box */
  overrideBox: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#FEF3C7',
    gap: 8,
  },
  overrideHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  overrideBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  overrideBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  overrideDiffText: {
    flex: 1,
    fontSize: 11.5,
    color: '#92400E',
    fontWeight: '600',
  },
  resetRowBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#078A45',
    textDecorationLine: 'underline',
  },
  reasonInputContainer: {
    gap: 4,
  },
  reasonLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  reasonInput: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCD34D',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    fontSize: 12.5,
    color: '#0F172A',
  },

  /* Empty Materials State */
  emptyMaterialsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMaterialsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptyMaterialsSubtitle: {
    fontSize: 11.5,
    color: '#94A3B8',
    textAlign: 'center',
  },

  /* Notes */
  notesInput: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    padding: 14,
    fontSize: 14,
    color: '#0F172A',
    textAlignVertical: 'top',
    minHeight: 70,
  },

  /* Feedback */
  feedbackBanner: {
    marginTop: 16,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: '#E6F7EE',
    borderColor: '#A7F3D0',
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  feedbackInfo: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
  },
  feedbackTextSuccess: {
    color: '#065F46',
  },
  feedbackTextError: {
    color: '#991B1B',
  },
  feedbackTextInfo: {
    color: '#1E40AF',
  },

  /* Submit Button */
  submitButton: {
    backgroundColor: '#078A45',
    borderRadius: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },

  /* Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalFieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  modalChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modalChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  modalChipSelected: {
    backgroundColor: '#E6F7EE',
    borderColor: '#0B8F52',
  },
  modalChipUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  modalChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalChipTextSelected: {
    color: '#0B8F52',
  },
  modalChipTextUnselected: {
    color: '#475569',
  },
  modalQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    backgroundColor: '#FFFFFF',
  },
  modalQtyInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalUnitLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    marginLeft: 8,
  },
  modalErrorText: {
    fontSize: 12,
    color: '#DC2626',
    marginTop: 8,
    fontWeight: '600',
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  modalAddBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#078A45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalAddBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
