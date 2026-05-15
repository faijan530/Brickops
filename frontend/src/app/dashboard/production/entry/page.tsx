"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Save, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { usePlants } from "@/modules/auth/hooks";
import { useBricks, useMaterials, useUnits } from "@/modules/master-data/hooks";
import { useProductionStore } from "@/modules/production/store";
import { productionSchema, type ProductionFormValues } from "@/modules/production/validation";

export default function ProductionEntryPage() {
  const router = useRouter();
  const plantsQuery = usePlants();
  const brickSizesQuery = useBricks();
  const materialsQuery = useMaterials();
  const unitsQuery = useUnits();

  const queueProduction = useProductionStore((s) => s.queueProduction);
  const [isSaving, setIsSaving] = useState(false);

  const {
    register,
    control,
    handleSubmit,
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
  const activePlants = plantsQuery.data ?? [];
  const activeBrickSizes = (brickSizesQuery.data ?? []).filter((b: any) => b.status === "ACTIVE");
  const activeMaterials = (materialsQuery.data ?? []).filter((m: any) => m.status === "ACTIVE");
  const activeUnits = (unitsQuery.data ?? []).filter((u: any) => u.status === "ACTIVE");

  const onSubmit = async (data: ProductionFormValues) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      queueProduction({
        ...data,
        productionDate: new Date(data.productionDate).toISOString()
      });
      alert("Production entry saved and queued for sync.");
      router.push("/dashboard/production");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">New Production Entry</h1>
          <p className="text-sm text-slate-600">Record daily brick production and raw material consumption.</p>
        </div>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Plant *</span>
            <select
              {...register("plantId")}
              className={`mt-1 block w-full rounded-lg border p-2 text-sm ${errors.plantId ? "border-red-500" : "border-slate-300"}`}
            >
              <option value="">Select Plant</option>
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
            <span className="text-sm font-medium text-slate-700">Shift</span>
            <select
              {...register("shift")}
              className="mt-1 block w-full rounded-lg border border-slate-300 p-2 text-sm"
            >
              <option value="">Select Shift</option>
              <option value="MORNING">Morning</option>
              <option value="AFTERNOON">Afternoon</option>
              <option value="NIGHT">Night</option>
            </select>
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
              </div>
            ))}
            {fields.length === 0 && (
              <p className="text-center text-sm text-slate-500 italic py-4">No materials consumed.</p>
            )}
          </div>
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
            <Save className="h-4 w-4" /> {isSaving ? "Saving..." : "Save Entry"}
          </button>
        </div>
      </form>
    </div>
  );
}
