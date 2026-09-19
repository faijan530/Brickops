import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coins,
  Factory,
  Layers,
  Sparkles,
  Sun,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickDatePickerModal } from '@/design-system/components/BrickDatePickerModal';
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
import { formatDate, formatNumber } from '@/core/i18n';
import { managementApi, type MasterRow, type PlantOption } from '@/modules/management/api';
import { authApi } from '@/modules/auth/api';
import {
  productionApi,
  normalizeRecipes,
  type CostPreviewResponse,
  type MaterialConsumption,
  type ProductionPayload,
  type Recipe,
} from './api';

type Draft = {
  plantId?: string | undefined;
  brickSizeId: string;
  recipeId?: string | undefined;
  quantity: string;
  shift: string;
  machineId?: string | undefined;
  shiftId?: string | undefined;
  supervisorUserId?: string | undefined;
  plannedQuantity?: string | undefined;
  notes: string;
  productionDate?: string | undefined;
  materialConsumptions: MaterialConsumption[];
};

const SHIFTS = ['Morning', 'Evening', 'Night', 'Full Day'];
const QUICK_QUANTITIES = [1000, 2500, 5000, 10000];

function isToday(d: Date): boolean {
  const today = new Date();
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
}

function isYesterday(d: Date): boolean {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return (
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear()
  );
}

export function ProductionEntryScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ correctFrom?: string }>();
  const correctionSourceId = typeof params.correctFrom === 'string' ? params.correctFrom : '';
  const qc = useQueryClient();
  const globalPlantId = useAppStore((s) => s.activePlantId);
  const setGlobalPlantId = useAppStore((s) => s.setActivePlantId);
  const user = useAuthAccessStore((s) => s.user);
  const access = useAuthAccessStore((s) => s.mode);
  const locale = useAppStore((s) => s.locale) ?? 'en-IN';

  const plantOptions = useDurableOptions<PlantOption[]>({
    namespace: 'production:plants',
    queryKey: ['masters', 'plants'],
    queryFn: managementApi.plants,
    empty: [],
  });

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
  const [selectedPlantId, setSelectedPlantId] = useState<string>(globalPlantId ?? '');
  const [showPlantSwitcher, setShowPlantSwitcher] = useState(false);
  const [brickSizeId, setBrickSizeId] = useState('');
  const [recipeId, setRecipeId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [shift, setShift] = useState('Morning');
  const [machineId, setMachineId] = useState('');
  const [structuredShiftId, setStructuredShiftId] = useState('');
  const [supervisorUserId, setSupervisorUserId] = useState('');
  const [plannedQuantity, setPlannedQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [materials, setMaterials] = useState<MaterialConsumption[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const [costPreview, setCostPreview] = useState<CostPreviewResponse | null>(null);
  const [isCostLoading, setIsCostLoading] = useState(false);

  // Manual material add modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedAddMaterialId, setSelectedAddMaterialId] = useState('');
  const [addMaterialQty, setAddMaterialQty] = useState('');
  const [addMaterialError, setAddMaterialError] = useState<string | null>(null);

  const effectivePlantId = selectedPlantId || globalPlantId || '';
  const currentPlantName = useMemo(
    () => plantOptions.data.find((p) => p.id === effectivePlantId)?.name || 'Main Manufacturing Plant',
    [plantOptions.data, effectivePlantId]
  );

  const machineOptions = useDurableOptions({
    namespace: `production:machines:${effectivePlantId || 'none'}`,
    queryKey: ['production', 'machines', effectivePlantId],
    queryFn: () => productionApi.machines(effectivePlantId),
    empty: [],
    enabled: Boolean(effectivePlantId),
  });

  const structuredShiftOptions = useDurableOptions({
    namespace: `production:shifts:${effectivePlantId || 'none'}`,
    queryKey: ['production', 'shifts', effectivePlantId],
    queryFn: () => productionApi.shifts(effectivePlantId),
    empty: [],
    enabled: Boolean(effectivePlantId),
  });

  const supervisorOptions = useDurableOptions({
    namespace: `production:supervisors:${effectivePlantId || 'none'}`,
    queryKey: ['production', 'supervisors', effectivePlantId],
    queryFn: () => productionApi.supervisors(effectivePlantId),
    empty: [],
    enabled: Boolean(effectivePlantId),
  });

  const eligibleSupervisors = supervisorOptions.data;

  // Auto-select initial plant if none set
  useEffect(() => {
    if (!selectedPlantId) {
      const fallback = globalPlantId || plantOptions.data[0]?.id || '';
      if (fallback) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedPlantId(fallback);
        if (!globalPlantId) {
          setGlobalPlantId(fallback);
        }
      }
    }
  }, [plantOptions.data, globalPlantId, selectedPlantId, setGlobalPlantId]);

  useEffect(() => {
    if (access !== 'OPERATIONAL') return;
    if (!machineOptions.isLoading && machineId && !machineOptions.data.some((row) => row.id === machineId)) setMachineId('');
    if (!structuredShiftOptions.isLoading && structuredShiftId && !structuredShiftOptions.data.some((row) => row.id === structuredShiftId)) setStructuredShiftId('');
    if (!supervisorOptions.isLoading && supervisorUserId && !eligibleSupervisors.some((row) => row.id === supervisorUserId)) setSupervisorUserId('');
  }, [
    access,
    machineId,
    machineOptions.data,
    machineOptions.isLoading,
    structuredShiftId,
    structuredShiftOptions.data,
    structuredShiftOptions.isLoading,
    supervisorUserId,
    supervisorOptions.isLoading,
    eligibleSupervisors,
  ]);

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
  const handleSelectProductionPlant = async (plantId: string) => {
    try {
      if (access === 'OPERATIONAL') {
        const selected = await authApi.setActivePlant(plantId);
        setSelectedPlantId(selected.activePlantId);
        setGlobalPlantId(selected.activePlantId);
      } else {
        setSelectedPlantId(plantId);
        setGlobalPlantId(plantId);
      }
      setMachineId('');
      setStructuredShiftId('');
      setSupervisorUserId('');
      setShowPlantSwitcher(false);
    } catch {
      setFeedback({
        type: 'error',
        message: 'Could not switch the active plant. Refresh access and try again.',
      });
    }
  };

  useEffect(() => {
    if (!correctionSourceId) return;
    if (access !== 'OPERATIONAL') {
      setFeedback({
        type: 'error',
        message: 'Correct Entry is online-only. Reconnect before loading the reversed production.',
      });
      return;
    }

    let cancelled = false;
    void productionApi.get(correctionSourceId)
      .then(async (source) => {
        if (cancelled) return;
        if (source.status !== 'REVERSED') {
          setFeedback({
            type: 'error',
            message: 'Only a reversed production can be used for Correct Entry.',
          });
          return;
        }

        await handleSelectProductionPlant(source.plantId);
        if (cancelled) return;
        setBrickSizeId(source.brickSizeId);
        setRecipeId(source.recipeId ?? '');
        setQuantity(String(source.quantityProduced ?? ''));
        setShift(source.shift ?? 'Morning');
        setMachineId(source.machineId ?? '');
        setStructuredShiftId(source.shiftId ?? '');
        setSupervisorUserId(source.supervisorUserId ?? '');
        setPlannedQuantity(source.plannedQuantity ?? '');
        setNotes(source.notes ?? '');
        const originalDate = new Date(source.productionDate);
        if (!Number.isNaN(originalDate.getTime()) && originalDate.getTime() <= Date.now()) {
          setSelectedDate(originalDate);
        }
        setMaterials((source.materialConsumptions ?? []).map((row) => ({
          materialId: row.materialId,
          unitId: row.unitId,
          quantityConsumed: Number(row.quantityConsumed),
          calculatedQuantity:
            row.calculatedQuantity == null ? undefined : Number(row.calculatedQuantity),
          isOverridden: Boolean(row.isOverridden),
          overrideReason: row.overrideReason ?? undefined,
        })));
        setFeedback({
          type: 'info',
          message: 'Correct Entry loaded. Saving will create a new production; the reversed original remains unchanged.',
        });
      })
      .catch(() => {
        if (!cancelled) {
          setFeedback({
            type: 'error',
            message: 'Could not load the reversed production for correction.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [correctionSourceId, access]);

  const handleSelectBrick = (bId: string) => {
    setBrickSizeId(bId);
    const defaultRec =
      normalizeRecipes(recipeOptions.data).find((r) => r.brickSizeId === bId && r.isDefault) ??
      normalizeRecipes(recipeOptions.data).find((r) => r.brickSizeId === bId);
    setRecipeId(defaultRec ? defaultRec.id : '');
  };

  // Date selection shortcuts
  const handleSetToday = () => {
    setSelectedDate(new Date());
  };

  const handleSetYesterday = () => {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    setSelectedDate(y);
  };

  // Load existing draft on initial mount
  useEffect(() => {
    if (!user || correctionSourceId) return;
    void readLatestDraft<Draft>(user.tenantId, user.id, 'PRODUCTION_DRAFT').then((row) => {
      if (!row) return;
      setDraftId(row.id);
      if (row.payload.plantId) {
        setSelectedPlantId(row.payload.plantId);
      }
      setBrickSizeId(row.payload.brickSizeId);
      setRecipeId(row.payload.recipeId ?? '');
      setQuantity(row.payload.quantity);
      setShift(row.payload.shift || 'Morning');
      setMachineId(row.payload.machineId ?? '');
      setStructuredShiftId(row.payload.shiftId ?? '');
      setSupervisorUserId(row.payload.supervisorUserId ?? '');
      setPlannedQuantity(row.payload.plannedQuantity ?? '');
      setNotes(row.payload.notes || '');
      if (row.payload.productionDate) {
        const parsed = new Date(row.payload.productionDate);
        if (!Number.isNaN(parsed.getTime())) {
          setSelectedDate(parsed);
        }
      }
      setMaterials(row.payload.materialConsumptions || []);
    });
  }, [user, correctionSourceId]);

  const draft: Draft = useMemo(
    () => ({
      plantId: effectivePlantId || undefined,
      brickSizeId,
      recipeId: recipeId || undefined,
      quantity,
      shift,
      machineId: machineId || undefined,
      shiftId: structuredShiftId || undefined,
      supervisorUserId: supervisorUserId || undefined,
      plannedQuantity: plannedQuantity || undefined,
      notes,
      productionDate: selectedDate.toISOString(),
      materialConsumptions: materials,
    }),
    [effectivePlantId, brickSizeId, recipeId, quantity, shift, machineId, structuredShiftId, supervisorUserId, plannedQuantity, notes, selectedDate, materials]
  );

  // Auto-save draft debounce
  useEffect(() => {
    if (!user || correctionSourceId || !effectivePlantId || (!brickSizeId && !quantity && !notes)) return;
    const timer = setTimeout(
      () =>
        void saveDraft({
          id: draftId ?? undefined,
          tenantId: user.tenantId,
          userId: user.id,
          plantId: effectivePlantId,
          type: 'PRODUCTION_DRAFT',
          payload: draft,
        }).then((id) => setDraftId(id)),
      500
    );
    return () => clearTimeout(timer);
  }, [draft, user, effectivePlantId, draftId, brickSizeId, quantity, notes, correctionSourceId]);

  // Live Auto-Calculation whenever brickSizeId, recipeId, or quantity changes
  const materialsRef = useRef(materials);
  useEffect(() => {
    materialsRef.current = materials;
  }, [materials]);

  useEffect(() => {
    const qty = Number(quantity);
    if (!brickSizeId || !Number.isFinite(qty) || qty <= 0) {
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

  // Live Cost Preview calculation when online
  useEffect(() => {
    const qty = Number(quantity);
    if (
      !effectivePlantId ||
      !Number.isFinite(qty) ||
      qty <= 0 ||
      materials.length === 0 ||
      access !== 'OPERATIONAL'
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCostPreview(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsCostLoading(true);
        const res = await productionApi.previewCost({
          plantId: effectivePlantId,
          quantityProduced: qty,
          materialConsumptions: materials.map((m) => ({
            materialId: m.materialId,
            quantityConsumed: m.quantityConsumed,
            calculatedQuantity: m.calculatedQuantity,
            isOverridden: m.isOverridden,
            overrideReason: m.overrideReason,
          })),
        });
        setCostPreview(res);
      } catch {
        setCostPreview(null);
      } finally {
        setIsCostLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [effectivePlantId, quantity, materials, access]);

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
      if (row.payload.plantId) {
        await handleSelectProductionPlant(row.payload.plantId);
      }
      if (row.payload.brickSizeId) setBrickSizeId(row.payload.brickSizeId);
      if (row.payload.recipeId) setRecipeId(row.payload.recipeId);
      if (row.payload.shift) setShift(row.payload.shift);
      setMachineId(row.payload.machineId ?? '');
      setStructuredShiftId(row.payload.shiftId ?? '');
      setSupervisorUserId(row.payload.supervisorUserId ?? '');
      setPlannedQuantity(row.payload.plannedQuantity ?? '');
      if (row.payload.quantity) setQuantity(row.payload.quantity);
      if (row.payload.notes) setNotes(row.payload.notes);
      if (row.payload.productionDate) {
        const parsedDate = new Date(row.payload.productionDate);
        if (!Number.isNaN(parsedDate.getTime()) && parsedDate.getTime() <= Date.now()) {
          setSelectedDate(parsedDate);
        }
      }
      if (row.payload.materialConsumptions?.length) {
        setMaterials(row.payload.materialConsumptions);
      }
      setFeedback({
        type: 'info',
        message: t('production.lastLoaded', {
          defaultValue: 'Loaded configuration from last production batch.',
        }),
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
    if (!user) return;
    if (correctionSourceId && access !== 'OPERATIONAL') {
      setFeedback({
        type: 'error',
        message: 'Correct Entry is online-only. Reconnect before saving.',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);

    if (!effectivePlantId) {
      setFeedback({
        type: 'error',
        message: t('production.selectPlant', {
          defaultValue: 'Please select a manufacturing plant.',
        }),
      });
      setBusy(false);
      return;
    }

    const qty = Number(quantity);
    if (!brickSizeId || !Number.isFinite(qty) || qty <= 0) {
      setFeedback({
        type: 'error',
        message: t('production.validation', {
          defaultValue: 'Please select a brick size and enter produced quantity.',
        }),
      });
      setBusy(false);
      return;
    }

    if (materials.length === 0) {
      setFeedback({
        type: 'error',
        message: t('production.noMaterials', {
          defaultValue: 'At least one material consumption entry is required.',
        }),
      });
      setBusy(false);
      return;
    }

    // Validate future date
    if (selectedDate.getTime() > Date.now() + 60000) {
      setFeedback({
        type: 'error',
        message: 'Production date cannot be in the future.',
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
            message: `Please enter an override reason (min 3 chars) for "${
              matObj?.name ?? 'overridden material'
            }".`,
          });
          setBusy(false);
          return;
        }
      }
    }

    const planned = plannedQuantity.trim() ? Number(plannedQuantity) : undefined;
    if (planned !== undefined && (!Number.isInteger(planned) || planned <= 0)) {
      setFeedback({ type: 'error', message: 'Planned quantity must be a positive whole number.' });
      setBusy(false);
      return;
    }

    const recipe = activeRecipes.find((r) => r.id === recipeId);
    const key = Crypto.randomUUID();
    const payload: ProductionPayload = {
      plantId: effectivePlantId,
      brickSizeId,
      productionDate: selectedDate.toISOString(),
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
      machineId: machineId || undefined,
      shiftId: structuredShiftId || undefined,
      supervisorUserId: supervisorUserId || undefined,
      plannedQuantity: planned,
      correctionOfProductionId: correctionSourceId || undefined,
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
          plantId: effectivePlantId,
          payload,
          aggregateKey: `production:${effectivePlantId}`,
        });
        setFeedback({
          type: 'success',
          message: t('sync.savedOnPhone', {
            defaultValue: 'Batch saved offline. Will sync when online.',
          }),
        });
      } else {
        await productionApi.create(payload);
        setFeedback({
          type: 'success',
          message: t('sync.savedToBrickOps', {
            defaultValue: 'Production batch recorded successfully!',
          }),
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
        plantId: effectivePlantId,
        type: 'PRODUCTION_LAST',
        payload: {
          plantId: effectivePlantId,
          brickSizeId,
          recipeId: recipeId || undefined,
          quantity,
          shift,
          machineId: machineId || undefined,
          shiftId: structuredShiftId || undefined,
          supervisorUserId: supervisorUserId || undefined,
          plannedQuantity: plannedQuantity || undefined,
          notes,
          productionDate: selectedDate.toISOString(),
          materialConsumptions: materials,
        },
      });

      setDraftId(null);
      setQuantity('');
      setNotes('');
      setMaterials([]);
      setCostPreview(null);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message || err?.message || 'Failed to record production batch.';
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
      {/* 1. Mint Screen Header */}
      <BrickScreenHeader
        title={correctionSourceId ? 'Correct production' : t('production.record', { defaultValue: 'Record production' })}
        subtitle={correctionSourceId
          ? 'Create a new corrected entry\nfrom the reversed original'
          : t('production.recordDesc', {
              defaultValue: 'Log daily brick production\nand auto-calculate materials',
            })}
        illustration={<ProductionHeaderIllustration width={128} height={102} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      <View style={s.bodyContainer}>
        {/* 2. Top Action Bar: Plant Context & Use last values */}
        <MotionView delay={30} duration={260} translateY={6}>
          <View style={s.topActionBar}>
            {/* Left: Interactive Plant Switcher Pill */}
            <PressableMotion
              scaleOnPress={0.96}
              style={s.plantBadgeButton}
              onPress={() => {
                if (plantOptions.data.length > 1) {
                  setShowPlantSwitcher((prev) => !prev);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Select Manufacturing Plant"
            >
              <View style={s.plantIconTile}>
                <Factory size={15} color="#078A45" />
              </View>
              <View style={s.plantTextCol}>
                <Text style={s.plantSubtitle}>Plant</Text>
                <Text style={s.plantNameText} numberOfLines={1}>
                  {currentPlantName}
                </Text>
              </View>
              {plantOptions.data.length > 1 ? (
                <ChevronDown
                  size={14}
                  color="#64748B"
                  style={{
                    marginLeft: 4,
                    transform: [{ rotate: showPlantSwitcher ? '180deg' : '0deg' }],
                  }}
                />
              ) : null}
            </PressableMotion>

            {/* Right: Use Last Values Button */}
            <PressableMotion
              scaleOnPress={0.94}
              style={s.useLastBtn}
              onPress={() => void repeat()}
              accessibilityRole="button"
              accessibilityLabel="Use last production setup"
            >
              <Clock size={12} color="#078A45" style={{ marginRight: 4 }} />
              <Text style={s.useLastBtnText}>
                {t('production.useLast', { defaultValue: 'Use last' })}
              </Text>
            </PressableMotion>
          </View>

          {/* Collapsible Plant Options Dropdown */}
          {showPlantSwitcher && plantOptions.data.length > 1 ? (
            <View style={s.plantDropdownContainer}>
              <Text style={s.plantDropdownTitle}>Select Manufacturing Plant</Text>
              <View style={s.plantDropdownList}>
                {plantOptions.data.map((p) => {
                  const isSelected = effectivePlantId === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      style={[
                        s.plantOptionRow,
                        isSelected && s.plantOptionRowSelected,
                      ]}
                      onPress={() => void handleSelectProductionPlant(p.id)}
                    >
                      <Factory size={16} color={isSelected ? '#078A45' : '#64748B'} />
                      <Text
                        style={[
                          s.plantOptionText,
                          isSelected && s.plantOptionTextSelected,
                        ]}
                      >
                        {p.name}
                      </Text>
                      {isSelected ? (
                        <Check size={16} color="#078A45" style={{ marginLeft: 'auto' }} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </MotionView>

        {/* 3. Form Container */}
        <MotionView delay={40} duration={260} translateY={6}>
          <View style={s.formContainer}>
            {/* 3A. UNIFIED BRICK & RECIPE SELECTION CARD */}
            <View style={s.sectionCard}>
              <View style={s.sectionCardHeader}>
                <View style={s.sectionHeaderIconTile}>
                  <Layers size={16} color="#0B8F52" />
                </View>
                <Text style={s.sectionTitle}>
                  {t('production.brick', { defaultValue: 'Brick / size' })}
                </Text>
              </View>

              {/* Brick Cards Grid */}
              <View style={s.brickCardsGrid}>
                {brickOptions.data.map((b) => {
                  const isSelected = brickSizeId === b.id;
                  return (
                    <PressableMotion
                      key={b.id}
                      scaleOnPress={0.96}
                      style={[
                        s.brickProductCard,
                        isSelected ? s.brickProductCardSelected : s.brickProductCardUnselected,
                      ]}
                      onPress={() => handleSelectBrick(b.id)}
                      accessibilityRole="button"
                    >
                      <View style={s.brickCardTopRow}>
                        <View
                          style={[
                            s.brickCardIconTile,
                            isSelected ? s.brickCardIconTileSelected : s.brickCardIconTileUnselected,
                          ]}
                        >
                          <IconIsometricBricksStack size={18} color={isSelected ? '#078A45' : '#64748B'} />
                        </View>
                        {isSelected ? (
                          <View style={s.selectedCheckDot}>
                            <Check size={10} color="#FFFFFF" strokeWidth={3} />
                          </View>
                        ) : null}
                      </View>

                      <Text
                        style={[
                          s.brickProductName,
                          isSelected ? s.brickProductNameSelected : s.brickProductNameUnselected,
                        ]}
                        numberOfLines={1}
                      >
                        {b.name}
                      </Text>

                      {b.sizeLabel ? (
                        <View
                          style={[
                            s.brickSizeBadge,
                            isSelected ? s.brickSizeBadgeSelected : s.brickSizeBadgeUnselected,
                          ]}
                        >
                          <Text
                            style={[
                              s.brickSizeBadgeText,
                              isSelected ? s.brickSizeBadgeTextSelected : s.brickSizeBadgeTextUnselected,
                            ]}
                          >
                            {b.sizeLabel}
                          </Text>
                        </View>
                      ) : null}
                    </PressableMotion>
                  );
                })}
              </View>

              {/* Linked Recipe Formula Bar */}
              {activeRecipes.length > 0 ? (
                <View style={s.recipeBarContainer}>
                  <Text style={s.recipeBarLabel}>
                    {t('production.recipe', { defaultValue: 'Recipe' })}:
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.recipePillsRow}>
                    {activeRecipes.map((r) => {
                      const isSelected = recipeId === r.id;
                      return (
                        <PressableMotion
                          key={r.id}
                          scaleOnPress={0.95}
                          style={[
                            s.recipePill,
                            isSelected ? s.recipePillSelected : s.recipePillUnselected,
                          ]}
                          onPress={() => setRecipeId(r.id)}
                          accessibilityRole="button"
                        >
                          <Text
                            style={[
                              s.recipePillName,
                              isSelected ? s.recipePillNameSelected : s.recipePillNameUnselected,
                            ]}
                          >
                            {r.name}
                          </Text>
                          <View
                            style={[
                              s.recipeVersionTag,
                              isSelected ? s.recipeVersionTagSelected : s.recipeVersionTagUnselected,
                            ]}
                          >
                            <Text
                              style={[
                                s.recipeVersionTagText,
                                isSelected ? s.recipeVersionTagTextSelected : s.recipeVersionTagTextUnselected,
                              ]}
                            >
                              v{r.version} {r.isDefault ? '★' : ''}
                            </Text>
                          </View>
                        </PressableMotion>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
            </View>

            {/* 3B. QUANTITY PRODUCED CARD */}
            <View style={[s.sectionCard, { marginTop: 14 }]}>
              <Text style={s.sectionTitle}>
                {t('production.quantity', { defaultValue: 'Quantity produced' })}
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
                <View style={s.qtyUnitBadge}>
                  <Text style={s.qtyUnitText}>pcs</Text>
                </View>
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
            </View>

            {/* 3C. STRUCTURED PRODUCTION CONTEXT */}
            <View style={[s.sectionCard, { marginTop: 14 }]}>
              <View style={s.sectionCardHeader}>
                <View style={s.sectionHeaderIconTile}>
                  <Factory size={16} color="#0B8F52" />
                </View>
                <Text style={s.sectionTitle}>Production context</Text>
              </View>

              <Text style={s.subSectionTitle}>Machine (optional)</Text>
              <View style={s.shiftsRow}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.shiftChip, !machineId ? s.shiftChipSelected : s.shiftChipUnselected]}
                  onPress={() => setMachineId('')}
                >
                  <Text style={[s.shiftChipText, !machineId ? s.shiftChipTextSelected : s.shiftChipTextUnselected]}>None</Text>
                </PressableMotion>
                {machineOptions.data.map((machine) => {
                  const selected = machineId === machine.id;
                  return (
                    <PressableMotion
                      key={machine.id}
                      scaleOnPress={0.95}
                      style={[s.shiftChip, selected ? s.shiftChipSelected : s.shiftChipUnselected]}
                      onPress={() => setMachineId(machine.id)}
                    >
                      <Text
                        numberOfLines={1}
                        style={[s.shiftChipText, selected ? s.shiftChipTextSelected : s.shiftChipTextUnselected]}
                      >
                        {machine.name}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </View>

              <Text style={s.subSectionTitle}>Shift (optional)</Text>
              <View style={s.shiftsRow}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.shiftChip, !structuredShiftId ? s.shiftChipSelected : s.shiftChipUnselected]}
                  onPress={() => setStructuredShiftId('')}
                >
                  <Text style={[s.shiftChipText, !structuredShiftId ? s.shiftChipTextSelected : s.shiftChipTextUnselected]}>None</Text>
                </PressableMotion>
                {structuredShiftOptions.data.map((row) => {
                  const selected = structuredShiftId === row.id;
                  return (
                    <PressableMotion
                      key={row.id}
                      scaleOnPress={0.95}
                      style={[s.shiftChip, selected ? s.shiftChipSelected : s.shiftChipUnselected]}
                      onPress={() => {
                        setStructuredShiftId(row.id);
                        setShift(row.name);
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={[s.shiftChipText, selected ? s.shiftChipTextSelected : s.shiftChipTextUnselected]}
                      >
                        {row.name}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </View>

              <Text style={s.subSectionTitle}>Supervisor (optional)</Text>
              <View style={s.shiftsRow}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.shiftChip, !supervisorUserId ? s.shiftChipSelected : s.shiftChipUnselected]}
                  onPress={() => setSupervisorUserId('')}
                >
                  <Text style={[s.shiftChipText, !supervisorUserId ? s.shiftChipTextSelected : s.shiftChipTextUnselected]}>None</Text>
                </PressableMotion>
                {eligibleSupervisors.map((person) => {
                  const selected = supervisorUserId === person.id;
                  return (
                    <PressableMotion
                      key={person.id}
                      scaleOnPress={0.95}
                      style={[s.shiftChip, selected ? s.shiftChipSelected : s.shiftChipUnselected]}
                      onPress={() => setSupervisorUserId(person.id)}
                    >
                      <Text
                        numberOfLines={1}
                        style={[s.shiftChipText, selected ? s.shiftChipTextSelected : s.shiftChipTextUnselected]}
                      >
                        {person.fullName}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </View>

              <Text style={s.subSectionTitle}>Planned quantity (optional)</Text>
              <View style={s.qtyInputRow}>
                <TextInput
                  style={s.qtyInput}
                  value={plannedQuantity}
                  onChangeText={setPlannedQuantity}
                  placeholder="Target"
                  placeholderTextColor="#94A3B8"
                  keyboardType="number-pad"
                />
                <View style={s.qtyUnitBadge}>
                  <Text style={s.qtyUnitText}>pcs</Text>
                </View>
              </View>

              {machineOptions.isCached || structuredShiftOptions.isCached || supervisorOptions.isCached ? (
                <Text style={s.contextCacheNote}>
                  Showing last verified production options while offline. Server access is rechecked during sync.
                </Text>
              ) : null}
            </View>

            {/* 3D. LEGACY SHIFT FALLBACK & DATE */}
            <View style={[s.sectionCard, { marginTop: 14 }]}>
              {/* Legacy Shift fallback for old clients/records */}
              {!structuredShiftId ? (
                <>
                  <Text style={s.subSectionTitle}>
                    {t('production.shift', { defaultValue: 'Legacy shift (optional)' })}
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
                </>
              ) : null}

              {/* Production Date Selector */}
              <View style={s.dateSectionHeader}>
                <Text style={s.subSectionTitle}>
                  {t('production.date', { defaultValue: 'Production date' })}
                </Text>
                <View style={s.dateBadge}>
                  <Text style={s.dateBadgeText}>{formatDate(selectedDate.toISOString(), locale)}</Text>
                </View>
              </View>
              <View style={s.datePillsRow}>
                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.datePill, isToday(selectedDate) && s.datePillActive]}
                  onPress={handleSetToday}
                  accessibilityRole="button"
                >
                  <Sun size={13} color={isToday(selectedDate) ? '#0B8F52' : '#64748B'} />
                  <Text style={[s.datePillText, isToday(selectedDate) && s.datePillTextActive]}>
                    {t('production.today', { defaultValue: 'Today' })}
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.95}
                  style={[s.datePill, isYesterday(selectedDate) && s.datePillActive]}
                  onPress={handleSetYesterday}
                  accessibilityRole="button"
                >
                  <Clock size={13} color={isYesterday(selectedDate) ? '#0B8F52' : '#64748B'} />
                  <Text style={[s.datePillText, isYesterday(selectedDate) && s.datePillTextActive]}>
                    {t('production.yesterday', { defaultValue: 'Yesterday' })}
                  </Text>
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.95}
                  style={[
                    s.datePill,
                    !isToday(selectedDate) && !isYesterday(selectedDate) && s.datePillActive,
                  ]}
                  onPress={() => setShowDatePicker(true)}
                  accessibilityRole="button"
                >
                  <Calendar
                    size={13}
                    color={!isToday(selectedDate) && !isYesterday(selectedDate) ? '#0B8F52' : '#64748B'}
                  />
                  <Text
                    style={[
                      s.datePillText,
                      !isToday(selectedDate) && !isYesterday(selectedDate) && s.datePillTextActive,
                    ]}
                  >
                    {t('production.customDate', { defaultValue: 'Custom' })}
                  </Text>
                </PressableMotion>
              </View>
            </View>

            {/* 4. MATERIAL CONSUMPTION SECTION */}
            <View style={[s.consumptionSection, { marginTop: 14 }]}>
              {/* Section Header */}
              <View style={s.consumptionHeaderRow}>
                <View style={s.consumptionHeaderLeft}>
                  <View style={s.consumptionIconTile}>
                    <IconClipboardCheck size={18} color="#0B8F52" />
                  </View>
                  <Text style={s.consumptionSectionTitle}>
                    {t('production.materials', { defaultValue: 'Material Consumption' })}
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
                      <Text style={s.resetAllBtnText}>Reset</Text>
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
                    <IconPlus size={13} color="#078A45" />
                    <Text style={s.addMaterialBtnText}>
                      {t('production.addMaterial', { defaultValue: 'Add material' })}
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
                        {/* Top Row: Icon + Name + Unit + Input + Delete */}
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
                          <View
                            style={[
                              s.materialQtyInputWrap,
                              isOverridden && s.materialQtyInputWrapOverridden,
                            ]}
                          >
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
                                <Text style={s.overrideDiffText} numberOfLines={1}>
                                  Calc: {m.calculatedQuantity} → Final: {m.quantityConsumed} (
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
                /* Empty Prompt State */
                <View style={s.emptyMaterialsBox}>
                  <Text style={s.emptyMaterialsTitle}>
                    {Number(quantity) > 0
                      ? 'No recipe materials linked to this brick size.'
                      : 'Enter production quantity above to calculate raw materials.'}
                  </Text>
                  <Text style={s.emptyMaterialsSubtitle}>
                    You can also tap &quot;+ Add material&quot; to manually add materials to this batch.
                  </Text>
                </View>
              )}
            </View>

            {/* Estimated Production Cost Preview (Admin Parity) */}
            {costPreview ? (
              <View style={s.costPreviewCard}>
                <View style={s.costPreviewHeader}>
                  <View style={s.costPreviewHeaderLeft}>
                    <Coins size={16} color="#0B8F52" />
                    <Text style={s.costPreviewTitle}>
                      {t('production.estimatedCost', { defaultValue: 'Estimated production cost' })}
                    </Text>
                  </View>
                  {isCostLoading ? (
                    <ActivityIndicator size="small" color="#0B8F52" />
                  ) : (
                    <View style={s.costLiveTag}>
                      <Text style={s.costLiveTagText}>ESTIMATE</Text>
                    </View>
                  )}
                </View>
                <View style={s.costStatsRow}>
                  <View style={s.costStatCol}>
                    <Text style={s.costStatLabel}>
                      {t('production.totalMaterialCost', { defaultValue: 'Total Material Cost' })}
                    </Text>
                    <Text style={s.costStatValue}>
                      ₹{Number(costPreview.totalMaterialCost).toFixed(2)}
                    </Text>
                  </View>
                  <View style={s.costDivider} />
                  <View style={s.costStatCol}>
                    <Text style={s.costStatLabel}>
                      {t('production.costPerBrick', { defaultValue: 'Cost per brick' })}
                    </Text>
                    <Text style={s.costStatValue}>
                      ₹{Number(costPreview.costPerBrick).toFixed(2)}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Field: Notes (Optional) */}
            <View style={[s.sectionCard, { marginTop: 14 }]}>
              <Text style={s.subSectionTitle}>
                {t('production.notes', { defaultValue: 'Notes (Optional)' })}
              </Text>
              <TextInput
                style={s.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder={t('production.notesBatchPlaceholder', {
                  defaultValue: 'Any additional remarks, chamber / mix batch details…',
                })}
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
              />
            </View>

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
                <View style={s.feedbackContentRow}>
                  {feedback.type === 'success' ? (
                    <CheckCircle2 size={16} color="#065F46" style={{ marginRight: 8 }} />
                  ) : feedback.type === 'error' ? (
                    <AlertCircle size={16} color="#991B1B" style={{ marginRight: 8 }} />
                  ) : (
                    <Clock size={16} color="#1E40AF" style={{ marginRight: 8 }} />
                  )}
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
                <View style={s.submitButtonContent}>
                  <Sparkles size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                  <Text style={s.submitButtonText}>
                    {t('production.save', { defaultValue: 'Record Production Batch' })}
                  </Text>
                </View>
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
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={s.modalBackdrop}
        >
          <View style={s.modalSheet}>
            <View style={s.modalHeader}>
              <View style={s.modalHeaderTitleRow}>
                <View style={s.modalHeaderIconTile}>
                  <IconPlus size={16} color="#078A45" />
                </View>
                <Text style={s.modalTitle}>Add Raw Material</Text>
              </View>
              <Pressable onPress={() => setShowAddModal(false)} hitSlop={8}>
                <IconClose size={20} color="#64748B" />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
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
        </KeyboardAvoidingView>
      </Modal>

      {/* Date Picker Modal */}
      <BrickDatePickerModal
        visible={showDatePicker}
        selectedDate={selectedDate.toISOString().split('T')[0]}
        maxDate={new Date().toISOString().split('T')[0]}
        onSelectDate={(val: string) => {
          if (val) {
            setSelectedDate(new Date(val));
          }
          setShowDatePicker(false);
        }}
        onClose={() => setShowDatePicker(false)}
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
    flexGrow: 1,
    gap: 0,
    paddingBottom: 96,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 32,
    flexGrow: 1,
  },

  /* Top Action Bar: Plant & Use Last Values */
  topActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 10,
  },
  plantBadgeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plantIconTile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plantTextCol: {
    flex: 1,
  },
  plantSubtitle: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  plantNameText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  useLastBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#E6F7EE',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  useLastBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#078A45',
  },

  /* Plant Dropdown Options */
  plantDropdownContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 12,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  plantDropdownTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  plantDropdownList: {
    gap: 6,
  },
  plantOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
  },
  plantOptionRowSelected: {
    backgroundColor: '#E6F7EE',
  },
  plantOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#334155',
  },
  plantOptionTextSelected: {
    color: '#078A45',
    fontWeight: '700',
  },

  /* Form Container & Section Cards */
  formContainer: {
    gap: 0,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  sectionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  sectionHeaderIconTile: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  subSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },

  /* Brick Cards Grid */
  brickCardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  brickProductCard: {
    flex: 1,
    minWidth: 135,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    backgroundColor: '#F8FAFC',
  },
  brickProductCardSelected: {
    backgroundColor: '#E6F7EE',
    borderColor: '#0B8F52',
    shadowColor: '#0B8F52',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 2,
  },
  brickProductCardUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  brickCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  brickCardIconTile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brickCardIconTileSelected: {
    backgroundColor: '#FFFFFF',
  },
  brickCardIconTileUnselected: {
    backgroundColor: '#EEF2F6',
  },
  selectedCheckDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0B8F52',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brickProductName: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  brickProductNameSelected: {
    color: '#0B8F52',
  },
  brickProductNameUnselected: {
    color: '#1E293B',
  },
  brickSizeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  brickSizeBadgeSelected: {
    backgroundColor: '#FFFFFF',
  },
  brickSizeBadgeUnselected: {
    backgroundColor: '#E2E8F0',
  },
  brickSizeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  brickSizeBadgeTextSelected: {
    color: '#078A45',
  },
  brickSizeBadgeTextUnselected: {
    color: '#64748B',
  },

  /* Recipe Bar */
  recipeBarContainer: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recipeBarLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  recipePillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  recipePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  recipePillSelected: {
    backgroundColor: '#E6F7EE',
    borderColor: '#0B8F52',
  },
  recipePillUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  recipePillName: {
    fontSize: 12,
    fontWeight: '600',
  },
  recipePillNameSelected: {
    color: '#0B8F52',
  },
  recipePillNameUnselected: {
    color: '#475569',
  },
  recipeVersionTag: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  recipeVersionTagSelected: {
    backgroundColor: '#DCFCE7',
  },
  recipeVersionTagUnselected: {
    backgroundColor: '#E2E8F0',
  },
  recipeVersionTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  recipeVersionTagTextSelected: {
    color: '#078A45',
  },
  recipeVersionTagTextUnselected: {
    color: '#64748B',
  },

  /* Quantity Input */
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    height: 52,
    marginTop: 8,
  },
  qtyInput: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyUnitBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  qtyUnitText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  quickQtyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  quickQtyChip: {
    flex: 1,
    minWidth: 65,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickQtyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },

  /* Shifts */
  shiftsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  shiftChip: {
    flex: 1,
    minWidth: 65,
    paddingVertical: 8,
    borderRadius: 9,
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
    fontSize: 12.5,
    fontWeight: '600',
  },
  shiftChipTextSelected: {
    color: '#0B8F52',
    fontWeight: '700',
  },
  shiftChipTextUnselected: {
    color: '#64748B',
  },

  contextCacheNote: {
    color: '#92400E',
    fontSize: 10.5,
    lineHeight: 16,
    marginTop: 2,
    backgroundColor: '#FFFBEB',
    borderRadius: 9,
    padding: 8,
  },

  /* Production Date */
  dateSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  dateBadge: {
    backgroundColor: '#E6F7EE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  dateBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0B8F52',
  },
  datePillsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  datePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  datePillActive: {
    backgroundColor: '#E6F7EE',
    borderColor: '#0B8F52',
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  datePillTextActive: {
    color: '#0B8F52',
    fontWeight: '700',
  },

  /* Material Consumption Section */
  consumptionSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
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
  consumptionIconTile: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  consumptionSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  matCountBadge: {
    backgroundColor: '#E6F7EE',
    paddingHorizontal: 7,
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
    gap: 6,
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
    fontSize: 11.5,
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
    fontSize: 13.5,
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
  materialQtyInputWrapOverridden: {
    borderColor: '#FCD34D',
    backgroundColor: '#FFFDF5',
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
    fontWeight: '600',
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
    fontSize: 11,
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
    fontSize: 11,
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
    fontSize: 10.5,
    fontWeight: '700',
    color: '#B45309',
  },
  overrideDiffText: {
    flex: 1,
    fontSize: 11,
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
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  reasonInput: {
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCD34D',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    fontSize: 12,
    color: '#0F172A',
  },

  /* Empty Materials State */
  emptyMaterialsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyMaterialsTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
    marginBottom: 4,
  },
  emptyMaterialsSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },

  /* Estimated Cost Preview Card */
  costPreviewCard: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    backgroundColor: '#F0FDF4',
    padding: 14,
  },
  costPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  costPreviewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  costPreviewTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
  costLiveTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  costLiveTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
  },
  costStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  costStatCol: {
    flex: 1,
  },
  costDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 12,
  },
  costStatLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  costStatValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },

  /* Notes (Optional) */
  notesInput: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    padding: 12,
    fontSize: 13.5,
    color: '#0F172A',
    textAlignVertical: 'top',
    minHeight: 68,
  },

  /* Feedback */
  feedbackBanner: {
    marginTop: 14,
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
  feedbackContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  feedbackText: {
    flex: 1,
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
    borderRadius: 16,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    shadowColor: '#078A45',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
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
  modalHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalHeaderIconTile: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#E6F7EE',
    alignItems: 'center',
    justifyContent: 'center',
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
