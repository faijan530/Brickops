"use client";

import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { useProductionRecipeDetail } from "@/modules/production/hooks";
import { getErrorMessage } from "@/utils/error";
import { RecipeForm } from "../../_components/RecipeForm";
import { useEffect, useState } from "react";

export default function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const [recipeId, setRecipeId] = useState<string>("");
  useEffect(() => {
    params.then((p) => setRecipeId(p.id));
  }, [params]);
  const query = useProductionRecipeDetail(recipeId || undefined);

  if (query.isLoading) return <TableSkeleton columns={3} rows={5} />;
  if (query.error) return <ErrorState message={getErrorMessage(query.error, "Unable to load recipe")} />;
  if (!query.data) return <EmptyState title="Recipe not found" description="The selected recipe does not exist." />;

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      <h1 className="text-2xl font-semibold text-slate-900">Edit Recipe</h1>
      <RecipeForm mode="edit" recipe={query.data} />
    </div>
  );
}

