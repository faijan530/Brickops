"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { useBricks } from "@/modules/master-data/hooks";
import { useProductionRecipeManagementList } from "@/modules/production/hooks";
import { getErrorMessage } from "@/utils/error";

export default function ProductionRecipeListPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [brickSizeId, setBrickSizeId] = useState<string>("");
  const [isDefault, setIsDefault] = useState<string>("");
  const [isActive, setIsActive] = useState<string>("true");

  const brickSizesQuery = useBricks();
  const filters = useMemo(() => ({
    page,
    pageSize: 10,
    search: search || undefined,
    brickSizeId: brickSizeId || undefined,
    isDefault: isDefault === "" ? undefined : isDefault === "true",
    isActive: isActive === "" ? undefined : isActive === "true"
  }), [page, search, brickSizeId, isDefault, isActive]);

  const recipesQuery = useProductionRecipeManagementList(filters);
  const recipes = recipesQuery.data?.items ?? [];

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">Production Recipes</h1>
            <p className="text-sm text-slate-600">Manage tenant-specific recipe definitions.</p>
          </div>
        </div>
        <Link href="/dashboard/production/recipes/new" className="rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white">New Recipe</Link>
      </div>

      <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search recipe or brick size" className="rounded-xl border border-slate-300 px-3 py-2 text-sm lg:col-span-2" />
        <select value={brickSizeId} onChange={(e) => { setBrickSizeId(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
          <option value="">All Brick Sizes</option>
          {(brickSizesQuery.data ?? []).map((brick) => (
            <option key={brick.id} value={brick.id}>{brick.name}</option>
          ))}
        </select>
        <select value={isDefault} onChange={(e) => { setIsDefault(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
          <option value="">All Defaults</option>
          <option value="true">Default</option>
          <option value="false">Non-default</option>
        </select>
        <select value={isActive} onChange={(e) => { setIsActive(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
          <option value="">All Status</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </section>

      {recipesQuery.isLoading ? <TableSkeleton columns={5} rows={6} /> : null}
      {recipesQuery.error ? <ErrorState message={getErrorMessage(recipesQuery.error, "Unable to fetch recipes")} /> : null}
      {!recipesQuery.isLoading && !recipesQuery.error && recipes.length === 0 ? <EmptyState title="No recipes found" description="Create your first production recipe to enable auto-consumption." /> : null}

      {recipes.length > 0 ? (
        <div className="space-y-3">
          {recipes.map((recipe) => (
            <Link key={recipe.id} href={`/dashboard/production/recipes/${recipe.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-slate-900">{recipe.name}</p>
                  <p className="text-sm text-slate-600">{recipe.brickSize?.name ?? recipe.brickSizeId}</p>
                </div>
                <div className="flex gap-2 text-xs">
                  {recipe.isDefault ? <span className="rounded-full bg-emerald-100 px-2 py-1 text-emerald-800">Default</span> : null}
                  <span className={`rounded-full px-2 py-1 ${recipe.isActive ? "bg-blue-100 text-blue-800" : "bg-slate-200 text-slate-700"}`}>{recipe.isActive ? "Active" : "Inactive"}</span>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">Materials: {recipe.materials.length} • Version: {recipe.version}</p>
            </Link>
          ))}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <span>Page {recipesQuery.data?.page ?? 1} / {recipesQuery.data?.totalPages ?? 1}</span>
            <div className="flex gap-2">
              <button type="button" disabled={(recipesQuery.data?.page ?? 1) <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40">Prev</button>
              <button type="button" disabled={(recipesQuery.data?.page ?? 1) >= (recipesQuery.data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-300 px-3 py-1 disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

