"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { usePlants } from "@/modules/auth/hooks";
import { useProductions } from "@/modules/production/hooks";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { getErrorMessage } from "@/utils/error";

export default function ProductionHistoryPage() {
  const [plantFilter, setPlantFilter] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const pageSize = 20;

  const plantsQuery = usePlants();
  const activePlants = plantsQuery.data ?? [];
  const productionsQuery = useProductions({
    plantId: plantFilter || undefined,
    page,
    pageSize
  });

  const productions = productionsQuery.data ?? [];
  const canGoNext = productions.length === pageSize;

  useEffect(() => {
    if (!activePlants.length) {
      if (plantFilter) setPlantFilter("");
      return;
    }
    if (!plantFilter || !activePlants.some((plant) => plant.id === plantFilter)) {
      setPlantFilter(activePlants[0].id);
    }
  }, [activePlants, plantFilter]);

  const totals = useMemo(() => {
    const totalQty = productions.reduce((acc, row) => acc + Number(row.quantityProduced || 0), 0);
    const totalCost = productions.reduce((acc, row) => acc + Number(row.costSnapshot?.totalMaterialCost || 0), 0);
    return { totalQty, totalCost };
  }, [productions]);

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Production History</h1>
          <p className="mt-1 text-sm text-slate-600">Review actual vs calculated consumption, overrides, and cost snapshots.</p>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={plantFilter}
            onChange={(e) => {
              setPlantFilter(e.target.value);
              setPage(1);
            }}
          >
            {activePlants.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">Page Quantity: {totals.totalQty.toLocaleString()}</div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">Page Cost: {totals.totalCost.toFixed(2)}</div>
        </div>
      </section>

      {productionsQuery.error ? (
        <ErrorState message={getErrorMessage(productionsQuery.error, "Unable to load production history.")} />
      ) : null}

      {productionsQuery.isLoading && !productions.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <TableSkeleton columns={5} rows={8} />
        </div>
      ) : productions.length === 0 ? (
        <EmptyState title="No Production History" description="No production records found for selected filters." />
      ) : (
        <div className="space-y-3">
          {productions.map((row) => {
            const hasOverrides = (row.materialConsumptions ?? []).some((mc) => mc.isOverridden);
            return (
              <article
                key={row.id}
                className={`rounded-2xl border bg-white p-4 ${hasOverrides ? "border-amber-300" : "border-slate-200"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{new Date(row.productionDate).toLocaleDateString()} • {row.plant?.name}</p>
                    <p className="text-xs text-slate-600">{row.brickSize?.name} ({row.brickSize?.sizeLabel}) • Qty {Number(row.quantityProduced).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    {hasOverrides ? (
                      <span className="inline-flex rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">Overrides</span>
                    ) : (
                      <span className="inline-flex rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800">Auto Only</span>
                    )}
                    <p className="mt-1 text-xs text-slate-600">Total: {Number(row.costSnapshot?.totalMaterialCost ?? 0).toFixed(2)}</p>
                    <p className="text-xs text-slate-600">/Brick: {Number(row.costSnapshot?.costPerBrick ?? 0).toFixed(4)}</p>
                  </div>
                </div>

                <button
                  type="button"
                  className="mt-3 text-xs font-medium text-[#9A3412] underline"
                  onClick={() => setExpandedId((curr) => (curr === row.id ? null : row.id))}
                >
                  {expandedId === row.id ? "Hide details" : "View details"}
                </button>

                {expandedId === row.id ? (
                  <div className="mt-3 space-y-2">
                    {(row.materialConsumptions ?? []).map((mc) => (
                      <div key={mc.id} className={`rounded-lg border px-3 py-2 text-xs ${mc.isOverridden ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50"}`}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{mc.material?.name}</p>
                          <p className="text-slate-700">{mc.unit?.code}</p>
                        </div>
                        <p className="mt-1 text-slate-700">
                          Calculated: {mc.calculatedQuantity ?? "-"} → Final: {mc.quantityConsumed}
                        </p>
                        {mc.isOverridden ? (
                          <>
                            <p className="mt-1 text-amber-900">Reason: {mc.overrideReason || "Not provided"}</p>
                            <p className="text-amber-900">
                              By: {mc.overrideActor?.fullName || mc.overrideActorId || "Unknown"} at{" "}
                              {mc.overrideTimestamp ? new Date(mc.overrideTimestamp).toLocaleString() : "N/A"}
                            </p>
                          </>
                        ) : null}
                      </div>
                    ))}
                    {(row.costSnapshot?.materialBreakdown ?? []).map((line: any) => (
                      <div key={`cost-${line.materialId}`} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                        <p className="text-slate-700">Cost Row: Material {line.materialId}, Qty {line.quantityConsumed}, Rate {line.unitRate}, Line {line.lineCost}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {productions.length > 0 ? (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-600">Page {page}</p>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50">Previous</button>
            <button disabled={!canGoNext} onClick={() => setPage((p) => p + 1)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50">Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
