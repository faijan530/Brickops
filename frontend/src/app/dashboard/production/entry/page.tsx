"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, Save, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePlants } from "@/modules/auth/hooks";
import { useBricks, useMaterials, useUnits } from "@/modules/master-data/hooks";
import { productionApi } from "@/modules/production/api";
import { useProductionRecipes } from "@/modules/production/hooks";
import { useProductionStore } from "@/modules/production/store";
import { productionSchema, type ProductionFormValues } from "@/modules/production/validation";
import { calculateFromRecipe } from "@/modules/production/calculation";
import { getErrorMessage } from "@/utils/error";

export default function ProductionEntryPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const correctionSourceId = searchParams.get("correctFrom") ?? "";
  const correctionAppliedRef = useRef<string | null>(null);
  const plantsQuery = usePlants();
  const brickSizesQuery = useBricks();
  const materialsQuery = useMaterials();
  const unitsQuery = useUnits();
  const [isAutoCalculating, setIsAutoCalculating] = useState(false);
  const [autoCalcError, setAutoCalcError] = useState<string | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>("");
  const [offlineCalcUsed, setOfflineCalcUsed] = useState(false);
  const [staleRecipeWarning, setStaleRecipeWarning] = useState<string | null>(null);
  const [costPreview, setCostPreview] = useState<{
    totalMaterialCost: string;
    costPerBrick: string;
    materialBreakdown: Array<{ materialId: string; quantityConsumed: string; unitRate: string; lineCost: string; isOverridden?: boolean }>;
  } | null>(null);
  const [costPreviewError, setCostPreviewError] = useState<string | null>(null);
  const [isCostPreviewLoading, setIsCostPreviewLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const queueProduction = useProductionStore((s) => s.queueProduction);
  const [isSaving, setIsSaving] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors }
  } = useForm<ProductionFormValues>({
    resolver: zodResolver(productionSchema),
    defaultValues: {
      productionDate: new Date().toISOString().slice(0, 10),
      materialConsumptions: []
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "materialConsumptions"
  });

  const selectedPlantId = watch("plantId");
  const selectedMachineId = watch("machineId");
  const selectedStructuredShiftId = watch("shiftId");
  const selectedSupervisorUserId = watch("supervisorUserId");
  const selectedBrickSizeId = watch("brickSizeId");
  const quantityProduced = watch("quantityProduced");
  const selectedFormRecipeId = watch("recipeId");
  const selectedFormRecipeVersion = watch("recipeVersion");
  const correctionSourceQuery = useQuery({
    queryKey: ["production", "correction-source", correctionSourceId],
    queryFn: () => productionApi.getProductionById(correctionSourceId),
    enabled: Boolean(correctionSourceId),
    retry: false
  });
  const recipeQuery = useProductionRecipes({ brickSizeId: selectedBrickSizeId || undefined });
  const machinesQuery = useQuery({
    queryKey: ["production", "machines", selectedPlantId],
    queryFn: () => productionApi.listMachines(selectedPlantId),
    enabled: Boolean(selectedPlantId),
    staleTime: 30_000
  });
  const shiftsQuery = useQuery({
    queryKey: ["production", "shifts", selectedPlantId],
    queryFn: () => productionApi.listShifts(selectedPlantId),
    enabled: Boolean(selectedPlantId),
    staleTime: 30_000
  });
  const supervisorsQuery = useQuery({
    queryKey: ["production", "supervisors", selectedPlantId],
    queryFn: () => productionApi.listSupervisors(selectedPlantId),
    enabled: Boolean(selectedPlantId),
    staleTime: 30_000
  });
  const activePlants = plantsQuery.data ?? [];
  const activeBrickSizes = (brickSizesQuery.data ?? []).filter((b: any) => b.status === "ACTIVE");
  const activeMaterials = (materialsQuery.data ?? []).filter((m: any) => m.status === "ACTIVE");
  const activeUnits = (unitsQuery.data ?? []).filter((u: any) => u.status === "ACTIVE");
  const activeRecipes = useMemo(() => (recipeQuery.data ?? []).filter((r) => r.isActive), [recipeQuery.data]);
  const activeMachines = machinesQuery.data ?? [];
  const activeShifts = shiftsQuery.data ?? [];
  const eligibleSupervisors = supervisorsQuery.data ?? [];
  const currentConsumptions = watch("materialConsumptions");
  const hasOverrides = useMemo(
    () =>
      (currentConsumptions ?? []).some(
        (row) => typeof row.calculatedQuantity === "number" && row.quantityConsumed !== row.calculatedQuantity
      ),
    [currentConsumptions]
  );

  useEffect(() => {
    if (!activePlants.length) return;
    if (!selectedPlantId) {
      setValue("plantId", activePlants[0].id, { shouldDirty: false });
    }
  }, [activePlants, selectedPlantId, setValue]);

  useEffect(() => {
    const source = correctionSourceQuery.data;
    if (!correctionSourceId || !source || correctionAppliedRef.current === source.id) return;
    if (source.status !== "REVERSED") {
      setSubmitError("Only a reversed production can be used for Correct Entry.");
      return;
    }

    correctionAppliedRef.current = source.id;
    setSelectedRecipeId(source.recipeId ?? "");
    reset({
      plantId: source.plantId,
      brickSizeId: source.brickSizeId,
      productionDate: new Date(source.productionDate).toISOString().slice(0, 10),
      shift: source.shift ?? "",
      machineId: source.machineId ?? "",
      shiftId: source.shiftId ?? "",
      supervisorUserId: source.supervisorUserId ?? "",
      plannedQuantity: source.plannedQuantity ? Number(source.plannedQuantity) : undefined,
      quantityProduced: Number(source.quantityProduced),
      notes: source.notes ?? "",
      recipeId: source.recipeId ?? "",
      recipeName: source.recipeName ?? "",
      recipeVersion: source.recipeVersion ?? undefined,
      materialConsumptions: (source.materialConsumptions ?? []).map((row) => ({
        materialId: row.materialId,
        unitId: row.unitId,
        quantityConsumed: Number(row.quantityConsumed),
        calculatedQuantity: row.calculatedQuantity == null ? undefined : Number(row.calculatedQuantity),
        isOverridden: Boolean(row.isOverridden),
        overrideReason: row.overrideReason ?? undefined
      }))
    });
  }, [correctionSourceId, correctionSourceQuery.data, reset]);

  useEffect(() => {
    if (selectedMachineId && !activeMachines.some((row) => row.id === selectedMachineId)) {
      setValue("machineId", "", { shouldDirty: true });
    }
    if (selectedStructuredShiftId && !activeShifts.some((row) => row.id === selectedStructuredShiftId)) {
      setValue("shiftId", "", { shouldDirty: true });
    }
    if (selectedSupervisorUserId && !eligibleSupervisors.some((row) => row.id === selectedSupervisorUserId)) {
      setValue("supervisorUserId", "", { shouldDirty: true });
    }
  }, [
    activeMachines,
    activeShifts,
    eligibleSupervisors,
    selectedMachineId,
    selectedStructuredShiftId,
    selectedSupervisorUserId,
    setValue
  ]);

  useEffect(() => {
    if (!selectedBrickSizeId) {
      if (selectedRecipeId) setSelectedRecipeId("");
      setValue("recipeId", "", { shouldDirty: false });
      setValue("recipeName", "", { shouldDirty: false });
      setValue("recipeVersion", undefined, { shouldDirty: false });
      return;
    }

    const correctionRecipeId = correctionSourceId
      ? correctionSourceQuery.data?.recipeId ?? undefined
      : undefined;
    const correctionRecipe = correctionRecipeId
      ? activeRecipes.find((recipe) => recipe.id === correctionRecipeId)
      : undefined;
    const defaultRecipe = correctionRecipe ?? activeRecipes.find((recipe) => recipe.isDefault) ?? activeRecipes[0];
    const nextRecipeId = defaultRecipe?.id ?? "";

    if (selectedRecipeId !== nextRecipeId) {
      setSelectedRecipeId(nextRecipeId);
    }
  }, [
    activeRecipes,
    selectedBrickSizeId,
    selectedRecipeId,
    setValue,
    correctionSourceId,
    correctionSourceQuery.data?.recipeId
  ]);

  useEffect(() => {
    if (!selectedRecipeId) {
      setValue("recipeId", "", { shouldDirty: false });
      setValue("recipeName", "", { shouldDirty: false });
      setValue("recipeVersion", undefined, { shouldDirty: false });
      return;
    }

    const selectedRecipe = activeRecipes.find((recipe) => recipe.id === selectedRecipeId);
    if (!selectedRecipe) return;

    setValue("recipeId", selectedRecipe.id, { shouldDirty: false });
    setValue("recipeName", selectedRecipe.name, { shouldDirty: false });
    setValue("recipeVersion", selectedRecipe.version, { shouldDirty: false });
  }, [activeRecipes, selectedRecipeId, setValue]);

  const onSubmit = async (data: ProductionFormValues) => {
    if (isSaving) return;
    setSubmitError(null);
    if (correctionSourceId && typeof navigator !== "undefined" && !navigator.onLine) {
      setSubmitError("Correct Entry is online-only. Reconnect before saving the corrected production.");
      return;
    }
    if (correctionSourceId && correctionSourceQuery.data?.status !== "REVERSED") {
      setSubmitError("The original production must be reversed before a corrected entry can be saved.");
      return;
    }
    if (staleRecipeWarning && navigator.onLine) {
      setAutoCalcError("Recipe version changed. Please recalculate before saving.");
      return;
    }
    setIsSaving(true);
    const saveStartedAt = Date.now();
    try {
      const payload = {
        ...data,
        machineId: data.machineId || undefined,
        shiftId: data.shiftId || undefined,
        supervisorUserId: data.supervisorUserId || undefined,
        correctionOfProductionId: correctionSourceId || undefined,
        recipeId: data.recipeId || undefined,
        recipeName: data.recipeName || undefined,
        recipeVersion: data.recipeVersion || undefined,
        materialConsumptions: data.materialConsumptions.map((row) => ({
          ...row,
          isOverridden: typeof row.calculatedQuantity === "number" ? row.quantityConsumed !== row.calculatedQuantity : !!row.isOverridden,
          overrideReason:
            typeof row.calculatedQuantity === "number" && row.quantityConsumed !== row.calculatedQuantity
              ? row.overrideReason?.trim() || undefined
              : undefined
        })),
        productionDate: new Date(data.productionDate).toISOString()
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        queueProduction(payload);
      } else {
        await productionApi.createProduction({
          ...payload,
          idempotencyKey: crypto.randomUUID()
        });
      }

      const elapsed = Date.now() - saveStartedAt;
      const minimumLoaderDurationMs = 900;
      if (elapsed < minimumLoaderDurationMs) {
        await new Promise((resolve) => setTimeout(resolve, minimumLoaderDurationMs - elapsed));
      }
      router.push("/dashboard/production");
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Unable to save production entry."));
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!selectedFormRecipeId || !selectedFormRecipeVersion) {
      setStaleRecipeWarning(null);
      return;
    }
    const current = activeRecipes.find((r) => r.id === selectedFormRecipeId);
    if (current && current.version !== selectedFormRecipeVersion) {
      setStaleRecipeWarning("Recipe was updated after this form loaded. Recalculate to use latest version before save.");
    } else {
      setStaleRecipeWarning(null);
    }
  }, [activeRecipes, selectedFormRecipeId, selectedFormRecipeVersion]);

  useEffect(() => {
    const rows = currentConsumptions ?? [];
    if (!quantityProduced || quantityProduced <= 0 || rows.length === 0) {
      setCostPreview(null);
      setCostPreviewError(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setIsCostPreviewLoading(true);
        setCostPreviewError(null);
        const res = await productionApi.previewProductionCost({
          quantityProduced,
          materialConsumptions: rows.map((row) => ({
            materialId: row.materialId,
            quantityConsumed: row.quantityConsumed,
            calculatedQuantity: row.calculatedQuantity,
            isOverridden: typeof row.calculatedQuantity === "number" ? row.quantityConsumed !== row.calculatedQuantity : !!row.isOverridden,
            overrideReason: row.overrideReason
          }))
        });
        setCostPreview(res);
      } catch {
        setCostPreview(null);
        setCostPreviewError("Cost preview unavailable");
      } finally {
        setIsCostPreviewLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [quantityProduced, currentConsumptions]);

  useEffect(() => {
    if (!selectedBrickSizeId || !quantityProduced || quantityProduced <= 0) return;
    const selected = selectedRecipeId || activeRecipes.find((r) => r.isDefault)?.id;
    if (!selected) return;

    const run = async () => {
      setIsAutoCalculating(true);
      setAutoCalcError(null);
      try {
        const previousByMaterial = new Map(
          (watch("materialConsumptions") ?? []).map((row) => [row.materialId, row])
        );
        const result = await productionApi.calculateAutoConsumption({
          brickSizeId: selectedBrickSizeId,
          quantityProduced,
          recipeId: selected
        });
        setOfflineCalcUsed(false);

        setValue("recipeId", result.recipe.id, { shouldDirty: true });
        setValue("recipeName", result.recipe.name, { shouldDirty: true });
        setValue("recipeVersion", result.recipe.version, { shouldDirty: true });
        setValue(
          "materialConsumptions",
          result.materialConsumptions.map((row) => ({
            materialId: row.materialId,
            unitId: row.unitId,
            quantityConsumed:
              previousByMaterial.get(row.materialId)?.isOverridden ||
              (typeof previousByMaterial.get(row.materialId)?.calculatedQuantity === "number" &&
                previousByMaterial.get(row.materialId)!.quantityConsumed !== previousByMaterial.get(row.materialId)!.calculatedQuantity)
                ? Number(previousByMaterial.get(row.materialId)!.quantityConsumed)
                : Number(row.calculatedQuantity),
            calculatedQuantity: Number(row.calculatedQuantity),
            overrideReason: previousByMaterial.get(row.materialId)?.overrideReason,
            isOverridden:
              previousByMaterial.get(row.materialId)?.isOverridden ||
              (typeof previousByMaterial.get(row.materialId)?.calculatedQuantity === "number" &&
                previousByMaterial.get(row.materialId)!.quantityConsumed !== previousByMaterial.get(row.materialId)!.calculatedQuantity) ||
              false
          })),
          { shouldDirty: true, shouldValidate: true }
        );
        setStaleRecipeWarning(null);
      } catch (error: any) {
        const fallbackRecipe = activeRecipes.find((r) => r.id === selected) ?? activeRecipes.find((r) => r.isDefault);
        if (!navigator.onLine && fallbackRecipe) {
          const previousByMaterial = new Map(
            (watch("materialConsumptions") ?? []).map((row) => [row.materialId, row])
          );
          const fallback = calculateFromRecipe(fallbackRecipe, quantityProduced);
          setValue("recipeId", fallbackRecipe.id, { shouldDirty: true });
          setValue("recipeName", fallbackRecipe.name, { shouldDirty: true });
          setValue("recipeVersion", fallbackRecipe.version, { shouldDirty: true });
          setValue(
            "materialConsumptions",
            fallback.map((row) => ({
              materialId: row.materialId,
              unitId: row.unitId,
              quantityConsumed:
                previousByMaterial.get(row.materialId)?.isOverridden ||
                (typeof previousByMaterial.get(row.materialId)?.calculatedQuantity === "number" &&
                  previousByMaterial.get(row.materialId)!.quantityConsumed !== previousByMaterial.get(row.materialId)!.calculatedQuantity)
                  ? Number(previousByMaterial.get(row.materialId)!.quantityConsumed)
                  : Number(row.calculatedQuantity),
              calculatedQuantity: Number(row.calculatedQuantity),
              overrideReason: previousByMaterial.get(row.materialId)?.overrideReason,
              isOverridden:
                previousByMaterial.get(row.materialId)?.isOverridden ||
                (typeof previousByMaterial.get(row.materialId)?.calculatedQuantity === "number" &&
                  previousByMaterial.get(row.materialId)!.quantityConsumed !== previousByMaterial.get(row.materialId)!.calculatedQuantity) ||
                false
            })),
            { shouldDirty: true, shouldValidate: true }
          );
          setOfflineCalcUsed(true);
          setAutoCalcError("Offline mode: calculated from cached recipe. Backend will validate on sync.");
        } else {
          setAutoCalcError(error?.response?.data?.message ?? "Auto calculation failed");
        }
      } finally {
        setIsAutoCalculating(false);
      }
    };

    void run();
  }, [selectedBrickSizeId, quantityProduced, selectedRecipeId, activeRecipes, setValue]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{correctionSourceId ? "Correct Production Entry" : "New Production Entry"}</h1>
          <p className="text-sm text-slate-600">
            {correctionSourceId
              ? "Create a new corrected production. The reversed original remains unchanged in history."
              : "Record daily brick production and raw material consumption."}
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {correctionSourceId ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Correct Entry is online-only. Review the prefilled values carefully; saving creates a new Production linked to the reversed original.
          </div>
        ) : null}
        {correctionSourceQuery.isError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            Unable to load the reversed production for correction.
          </div>
        ) : null}
        {submitError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {submitError}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Plant *</span>
            <select
              {...register("plantId")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.plantId ? "border-red-500" : "border-slate-300"}`}
            >
              {activePlants.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {errors.plantId && <p className="mt-1 text-xs text-red-500">{errors.plantId.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Production Date *</span>
            <input
              type="date"
              {...register("productionDate")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.productionDate ? "border-red-500" : "border-slate-300"}`}
            />
            {errors.productionDate && <p className="mt-1 text-xs text-red-500">{errors.productionDate.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Brick Size *</span>
            <select
              {...register("brickSizeId")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.brickSizeId ? "border-red-500" : "border-slate-300"}`}
            >
              <option value="">Select Brick Size</option>
              {activeBrickSizes.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.sizeLabel})</option>
              ))}
            </select>
            {errors.brickSizeId && <p className="mt-1 text-xs text-red-500">{errors.brickSizeId.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Machine</span>
            <select
              {...register("machineId")}
              disabled={!selectedPlantId || machinesQuery.isLoading}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm disabled:bg-slate-50"
            >
              <option value="">No machine selected</option>
              {activeMachines.map((machine) => (
                <option key={machine.id} value={machine.id}>
                  {machine.name}{machine.code ? ` · ${machine.code}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Shift</span>
            <select
              {...register("shiftId")}
              disabled={!selectedPlantId || shiftsQuery.isLoading}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm disabled:bg-slate-50"
            >
              <option value="">No structured shift selected</option>
              {activeShifts.map((shift) => (
                <option key={shift.id} value={shift.id}>
                  {shift.name}{shift.startTime && shift.endTime ? ` · ${shift.startTime}–${shift.endTime}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Supervisor</span>
            <select
              {...register("supervisorUserId")}
              disabled={!selectedPlantId || supervisorsQuery.isLoading}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm disabled:bg-slate-50"
            >
              <option value="">No supervisor selected</option>
              {eligibleSupervisors.map((person) => (
                <option key={person.id} value={person.id}>{person.fullName} · {person.role.name}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Planned Quantity</span>
            <input
              type="number"
              step="1"
              min="1"
              {...register("plannedQuantity")}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm"
              placeholder="Optional target, e.g. 5500"
            />
            {errors.plannedQuantity && <p className="mt-1 text-xs text-red-500">{errors.plannedQuantity.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Legacy Shift / Note</span>
            <select
              {...register("shift")}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm"
            >
              <option value="">Not required</option>
              <option value="MORNING">Morning</option>
              <option value="AFTERNOON">Afternoon</option>
              <option value="NIGHT">Night</option>
            </select>
            <span className="mt-1 block text-xs text-slate-500">Kept for compatibility with older production records. Prefer the structured Shift above.</span>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">Quantity Produced (Bricks) *</span>
            <input
              type="number"
              step="1"
              {...register("quantityProduced")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.quantityProduced ? "border-red-500" : "border-slate-300"}`}
              placeholder="e.g. 5000"
            />
            {errors.quantityProduced && <p className="mt-1 text-xs text-red-500">{errors.quantityProduced.message}</p>}
          </label>

          <label className="block sm:col-span-2">
            <span className="text-sm font-medium text-slate-700">Notes (Optional)</span>
            <textarea
              {...register("notes")}
              rows={2}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm"
              placeholder="Any additional information..."
            />
          </label>
        </div>

        <hr className="border-slate-100" />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Recipe *</span>
            <select
              value={selectedRecipeId}
              onChange={(e) => setSelectedRecipeId(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm"
            >
              <option value="">Use Default Recipe</option>
              {activeRecipes.map((r) => (
                <option key={r.id} value={r.id}>{r.name}{r.isDefault ? " (Default)" : ""}</option>
              ))}
            </select>
            {autoCalcError && <p className="mt-1 text-xs text-red-500">{autoCalcError}</p>}
          </label>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <p>{isAutoCalculating ? "Calculating material consumption..." : "Material rows are auto-calculated from recipe and remain editable for supervisor overrides."}</p>
            {offlineCalcUsed ? <p className="mt-1 text-amber-700">Using offline cached calculation.</p> : null}
            {hasOverrides ? <p className="mt-1 text-[#9A3412]">Manual overrides are preserved on recalculation.</p> : null}
          </div>
        </div>
        {staleRecipeWarning ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {staleRecipeWarning}
            <button type="button" onClick={() => setSelectedRecipeId((v) => v)} className="ml-2 underline">Recalculate</button>
          </div>
        ) : null}
        <hr className="border-slate-100" />

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Material Consumptions</h2>
            <button
              type="button"
              onClick={() => append({ materialId: "", unitId: "", quantityConsumed: 0 })}
              className="inline-flex items-center gap-1 rounded-lg border border-[#C2410C] bg-[#C2410C]/10 px-3 py-1.5 text-xs font-semibold text-[#C2410C] transition hover:bg-[#C2410C]/20"
            >
              <Plus className="h-4 w-4" /> Add Material
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="relative rounded-xl border border-slate-200 bg-slate-50 p-4">
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="absolute right-2 top-2 rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
                  title="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <div className="grid gap-4 pr-6 grid-cols-1 sm:grid-cols-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Material *</span>
                    <select
                      {...register(`materialConsumptions.${index}.materialId` as const)}
                      className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.materialConsumptions?.[index]?.materialId ? "border-red-500" : "border-slate-300"}`}
                      onChange={(e) => {
                        const matId = e.target.value;
                        const mat = activeMaterials.find((m: any) => m.id === matId);
                        if (mat?.unitId) {
                          setValue(`materialConsumptions.${index}.unitId`, mat.unitId, { shouldValidate: true, shouldDirty: true });
                        }
                      }}
                    >
                      <option value="">Select Material</option>
                      {activeMaterials.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Unit *</span>
                    <select
                      {...register(`materialConsumptions.${index}.unitId` as const)}
                      className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.materialConsumptions?.[index]?.unitId ? "border-red-500" : "border-slate-300"}`}
                    >
                      <option value="">Select Unit</option>
                      {activeUnits.map((u) => (
                        <option key={u.id} value={u.id}>{u.code}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Quantity Consumed *</span>
                    <input
                      type="number"
                      step="any"
                      {...register(`materialConsumptions.${index}.quantityConsumed` as const)}
                      className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.materialConsumptions?.[index]?.quantityConsumed ? "border-red-500" : "border-slate-300"}`}
                    />
                  </label>
                </div>
                {typeof watch(`materialConsumptions.${index}.calculatedQuantity` as const) === "number" ? (
                  <div
                    className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                      watch(`materialConsumptions.${index}.quantityConsumed` as const) !== watch(`materialConsumptions.${index}.calculatedQuantity` as const)
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">
                        {watch(`materialConsumptions.${index}.quantityConsumed` as const) !== watch(`materialConsumptions.${index}.calculatedQuantity` as const)
                          ? "Overridden"
                          : "Auto calculated"}
                      </span>
                      <span>
                        Calculated: {watch(`materialConsumptions.${index}.calculatedQuantity` as const)} → Final: {watch(`materialConsumptions.${index}.quantityConsumed` as const)}
                      </span>
                    </div>
                    {watch(`materialConsumptions.${index}.quantityConsumed` as const) !== watch(`materialConsumptions.${index}.calculatedQuantity` as const) ? (
                      <label className="mt-2 block">
                        <span className="text-xs font-medium text-slate-700">Override reason</span>
                        <input
                          type="text"
                          {...register(`materialConsumptions.${index}.overrideReason` as const)}
                          placeholder="e.g. Moisture variance in fly ash lot"
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
                        />
                      </label>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}
            {fields.length === 0 && (
              <p className="text-center text-sm text-slate-500 italic py-4">No materials consumed.</p>
            )}
          </div>
          {hasOverrides ? (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setValue(
                    "materialConsumptions",
                    (watch("materialConsumptions") ?? []).map((row) => ({
                      ...row,
                      quantityConsumed: typeof row.calculatedQuantity === "number" ? row.calculatedQuantity : row.quantityConsumed,
                      isOverridden: false
                    })),
                    { shouldDirty: true, shouldValidate: true }
                  )
                }
                className="rounded-lg border border-slate-300 px-3 py-1 text-xs"
              >
                Reset Overrides
              </button>
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Estimated Production Cost</h3>
            <span className="text-xs text-slate-500">{isCostPreviewLoading ? "Calculating..." : "Preview only"}</span>
          </div>
          {costPreviewError ? <p className="mt-2 text-xs text-amber-700">{costPreviewError}</p> : null}
          {costPreview ? (
            <>
              <div className="mt-3 grid gap-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <p className="text-xs text-slate-600">Total Material Cost</p>
                  <p className="text-lg font-semibold text-slate-900">{Number(costPreview.totalMaterialCost).toFixed(2)}</p>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {costPreview.materialBreakdown.map((row) => {
                  const materialName = activeMaterials.find((m) => m.id === row.materialId)?.name ?? row.materialId;
                  return (
                    <div key={row.materialId} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                      <div>
                        <p className="font-medium text-slate-900">{materialName}</p>
                        <p className="text-slate-600">Qty {row.quantityConsumed} × Rate {row.unitRate}</p>
                      </div>
                      <p className="font-semibold text-slate-900">{row.lineCost}</p>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="mt-2 text-xs text-slate-500">Enter quantity and material rows to preview estimated cost.</p>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
          <Link href="/dashboard/production" className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C2410C] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isSaving ? "Saving..." : "Save Entry"}
          </button>
        </div>
      </form>
    </div>
  );
}
