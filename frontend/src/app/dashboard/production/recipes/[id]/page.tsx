"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { useProductionRecipeDetail } from "@/modules/production/hooks";
import { getErrorMessage } from "@/utils/error";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";

export default function RecipeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [recipeId, setRecipeId] = useState<string>("");
  useEffect(() => {
    params.then((p) => setRecipeId(p.id));
  }, [params]);
  const query = useProductionRecipeDetail(recipeId || undefined);

  if (query.isLoading) return <div className="space-y-4"><PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" /><TableSkeleton columns={3} rows={5} /></div>;
  if (query.error) return <div className="space-y-4"><PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" /><ErrorState message={getErrorMessage(query.error, "Unable to load recipe")} /></div>;
  if (!query.data) return <div className="space-y-4"><PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" /><EmptyState title="Recipe not found" description="The selected recipe does not exist." /></div>;

  const recipe = query.data;

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      <PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{recipe.name}</h1>
          <p className="text-sm text-slate-600">Brick size: {recipe.brickSize?.name ?? recipe.brickSizeId}</p>
        </div>
        <Link href={`/dashboard/production/recipes/${recipe.id}/edit`} className="rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white">Edit</Link>
      </div>

      <div className="flex gap-2 text-xs">
        {recipe.isDefault ? <span className="rounded-full bg-emerald-100 px-2 py-1 text-emerald-800">Default</span> : null}
        <span className={`rounded-full px-2 py-1 ${recipe.isActive ? "bg-blue-100 text-blue-800" : "bg-slate-200 text-slate-700"}`}>{recipe.isActive ? "Active" : "Inactive"}</span>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">Version {recipe.version}</span>
      </div>

      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-slate-900">Materials</h2>
        {recipe.materials.map((row) => (
          <div key={row.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
            <span>{row.material?.name ?? row.materialId}</span>
            <span>{row.consumptionPerUnit} {row.unit?.code}</span>
          </div>
        ))}
      </section>
    </div>
  );
}

