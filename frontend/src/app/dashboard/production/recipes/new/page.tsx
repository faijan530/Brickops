"use client";

import { RecipeForm } from "../_components/RecipeForm";

export default function NewRecipePage() {
  return (
    <div className="space-y-4 pb-20 md:pb-6">
      <h1 className="text-2xl font-semibold text-slate-900">Create Recipe</h1>
      <RecipeForm mode="create" />
    </div>
  );
}

