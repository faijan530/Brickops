"use client";

import { useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useBricks, useMaterials, useUnits } from "@/modules/master-data/hooks";
import { productionApi, type ProductionRecipeDto } from "@/modules/production/api";
import { getErrorMessage } from "@/utils/error";

const schema = z.object({
  name: z.string().min(1, "Recipe name is required"),
  brickSizeId: z.string().min(1, "Brick size is required"),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  version: z.number().int().positive().optional(),
  materials: z.array(z.object({
    materialId: z.string().min(1, "Material is required"),
    unitId: z.string().min(1, "Unit is required"),
    consumptionPerUnit: z.coerce.number().positive("Consumption must be greater than 0")
  })).min(1, "At least one material is required")
}).superRefine((value, ctx) => {
  const seen = new Set<string>();
  value.materials.forEach((row, idx) => {
    if (seen.has(row.materialId)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["materials", idx, "materialId"], message: "Material cannot repeat" });
    }
    seen.add(row.materialId);
  });
  if (value.isDefault && !value.isActive) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["isActive"], message: "Default recipe must be active" });
  }
});

type FormValues = z.infer<typeof schema>;

export function RecipeForm({ mode, recipe }: { mode: "create" | "edit"; recipe?: ProductionRecipeDto }) {
  const router = useRouter();
  const bricks = (useBricks().data ?? []).filter((x: any) => x.status === "ACTIVE");
  const materials = (useMaterials().data ?? []).filter((x: any) => x.status === "ACTIVE");
  const units = (useUnits().data ?? []).filter((x: any) => x.status === "ACTIVE");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { register, handleSubmit, control, setValue, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: recipe ? {
      name: recipe.name,
      brickSizeId: recipe.brickSizeId,
      isDefault: recipe.isDefault,
      isActive: recipe.isActive,
      version: recipe.version,
      materials: recipe.materials.map((m) => ({
        materialId: m.materialId,
        unitId: m.unitId,
        consumptionPerUnit: Number(m.consumptionPerUnit)
      }))
    } : {
      name: "",
      brickSizeId: "",
      isDefault: false,
      isActive: true,
      materials: [{ materialId: "", unitId: "", consumptionPerUnit: 0 }]
    }
  });

  const { fields, append, remove } = useFieldArray({ control, name: "materials" });
  const materialById = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);
  const watchedMaterials = watch("materials");

  const onSubmit = async (values: FormValues) => {
    setSaving(true);
    setError(null);
    try {
      if (mode === "create") {
        const { version, ...createValues } = values;
        await productionApi.createProductionRecipe({ ...createValues, idempotencyKey: crypto.randomUUID() });
      } else if (recipe) {
        await productionApi.updateProductionRecipe(recipe.id, { ...values, idempotencyKey: crypto.randomUUID() });
      }
      router.push("/dashboard/production/recipes");
    } catch (err: any) {
      setError(getErrorMessage(err, "Failed to save recipe"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Recipe Name *</span>
          <input {...register("name")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          {errors.name ? <p className="mt-1 text-xs text-red-500">{errors.name.message}</p> : null}
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Brick Size *</span>
          <select {...register("brickSizeId")} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select</option>
            {bricks.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          {errors.brickSizeId ? <p className="mt-1 text-xs text-red-500">{errors.brickSizeId.message}</p> : null}
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register("isDefault")} /> Mark as default</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register("isActive")} /> Active</label>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Materials</h3>
          <button type="button" onClick={() => append({ materialId: "", unitId: "", consumptionPerUnit: 0 })} className="rounded-lg border border-slate-300 px-3 py-1 text-xs">Add</button>
        </div>
        {fields.map((field, idx) => (
          <div key={field.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-4">
            <select
              {...register(`materials.${idx}.materialId` as const)}
              onChange={(e) => {
                const mat = materialById.get(e.target.value);
                if (mat?.unitId) setValue(`materials.${idx}.unitId`, mat.unitId, { shouldDirty: true, shouldValidate: true });
              }}
              className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
            >
              <option value="">Material</option>
              {materials.map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <select {...register(`materials.${idx}.unitId` as const)} className="rounded-lg border border-slate-300 px-2 py-2 text-sm">
              <option value="">Unit</option>
              {units.map((u: any) => <option key={u.id} value={u.id}>{u.code}</option>)}
            </select>
            <input type="number" step="any" {...register(`materials.${idx}.consumptionPerUnit` as const)} placeholder="Per brick" className="rounded-lg border border-slate-300 px-2 py-2 text-sm" />
            <button type="button" onClick={() => remove(idx)} className="rounded-lg border border-rose-200 px-2 py-2 text-sm text-rose-700">Remove</button>
            <div className="sm:col-span-4 text-xs text-red-500">
              {errors.materials?.[idx]?.materialId?.message || errors.materials?.[idx]?.unitId?.message || errors.materials?.[idx]?.consumptionPerUnit?.message}
            </div>
            {(() => {
              const matId = watchedMaterials?.[idx]?.materialId ?? "";
              const unitId = watchedMaterials?.[idx]?.unitId ?? "";
              const mat = materialById.get(matId);
              const unitCode = units.find((u: any) => u.id === unitId)?.code?.toUpperCase();
              if (mat && unitId && mat.unitId !== unitId) {
                return <div className="sm:col-span-4 text-xs text-amber-700">Selected unit does not match material base unit. Correct unit will be auto-applied on selection.</div>;
              }
              if (mat?.name?.trim().toLowerCase() === "cement" && unitCode === "BAG") {
                return <div className="sm:col-span-4 text-xs text-slate-600">For Cement in BAG, enter value in KG per brick. System converts internally using 1 BAG = 50 KG.</div>;
              }
              return null;
            })()}
          </div>
        ))}
        {typeof errors.materials?.message === "string" ? <p className="text-xs text-red-500">{errors.materials.message}</p> : null}
      </div>

      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => router.back()} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">Cancel</button>
        <button disabled={saving} type="submit" className="rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Saving..." : mode === "create" ? "Create Recipe" : "Save Recipe"}</button>
      </div>
    </form>
  );
}

