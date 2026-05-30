"use client";

import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { useProductionRecipeDetail } from "@/modules/production/hooks";
import { getErrorMessage } from "@/utils/error";
import { RecipeForm } from "../../_components/RecipeForm";
import { useEffect, useState } from "react";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";

export default function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const [recipeId, setRecipeId] = useState<string>("");
  useEffect(() => {
    params.then((p) => setRecipeId(p.id));
  }, [params]);
  const query = useProductionRecipeDetail(recipeId || undefined);

  if (query.isLoading) return <div className="space-y-4"><PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" /><TableSkeleton columns={3} rows={5} /></div>;
  if (query.error) return <div className="space-y-4"><PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" /><ErrorState message={getErrorMessage(query.error, "Unable to load recipe")} /></div>;
  if (!query.data) return <div className="space-y-4"><PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" /><EmptyState title="Recipe not found" description="The selected recipe does not exist." /></div>;

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      <PageBackLink href="/dashboard/production/recipes" label="Back to Recipes" />
      <h1 className="text-2xl font-semibold text-slate-900">Edit Recipe</h1>
      <RecipeForm mode="edit" recipe={query.data} />
    </div>
  );
}

