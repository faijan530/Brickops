"use client";

import { useMemo, useState } from "react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { usePlants } from "@/modules/auth/hooks";
import { MaterialStockDto } from "@/modules/inventory/api";
import { useLowStock, useUpdateLowStockThreshold } from "@/modules/inventory/hooks";
import { useInventoryStore } from "@/modules/inventory/store";
import { getErrorMessage } from "@/utils/error";

type SeverityFilter = "ALL" | "LOW" | "CRITICAL" | "OUT_OF_STOCK";

export default function LowStockPage() {
  const [plantId, setPlantId] = useState("");
  const [severity, setSeverity] = useState<SeverityFilter>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const low = useLowStock(plantId ? { plantId } : undefined);
  const plants = usePlants();
  const cached = useInventoryStore((s) => s.cachedLowStock);
  const updateThreshold = useUpdateLowStockThreshold();

  const rows = useMemo(() => {
    const source = low.data ?? (low.error ? cached : []);
    return source
      .filter((row) => (severity === "ALL" ? true : row.severity === severity))
      .sort((a, b) => Number(b.shortageQty ?? 0) - Number(a.shortageQty ?? 0));
  }, [low.data, low.error, cached, severity]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => rows.slice((safePage - 1) * pageSize, safePage * pageSize), [rows, safePage, pageSize]);

  const updateStockThreshold = async (row: MaterialStockDto) => {
    const next = window.prompt("Set new threshold", String(Number(row.lowStockThreshold ?? 0)));
    if (next == null) return;
    const parsed = Number(next);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    await updateThreshold.mutateAsync({ stockId: row.id, lowStockThreshold: parsed });
  };

  return (
    <div className="space-y-4 pb-16 md:pb-4">
      <h1 className="text-2xl font-semibold">Low Stock Alerts</h1>
      {low.error && !cached.length ? <ErrorState message={getErrorMessage(low.error, "Unable to load low stock alerts")} /> : null}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
          <select value={plantId} onChange={(e) => { setPlantId(e.target.value); setPage(1); }}>
            <option value="">All Plants</option>
            {(plants.data ?? []).map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
          </select>
          <select value={severity} onChange={(e) => { setSeverity(e.target.value as SeverityFilter); setPage(1); }}>
            <option value="ALL">All Severity</option>
            <option value="LOW">LOW</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="OUT_OF_STOCK">OUT OF STOCK</option>
          </select>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            {[10, 20, 50].map((size) => <option key={size} value={size}>{size} / page</option>)}
          </select>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {low.isLoading && !rows.length ? (
          <div className="p-4">
            <TableSkeleton rows={8} columns={7} />
          </div>
        ) : null}
        {!low.isLoading && !paged.length ? (
          <div className="p-4">
            <EmptyState title="No low stock alerts" description="All materials are healthy for selected filters." />
          </div>
        ) : null}
        {!low.isLoading && paged.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                  <tr>
                    <th className="px-3 py-3">Material</th>
                    <th className="px-3 py-3">Plant</th>
                    <th className="px-3 py-3 text-right">Available</th>
                    <th className="px-3 py-3 text-right">Threshold</th>
                    <th className="px-3 py-3 text-right">Shortage</th>
                    <th className="px-3 py-3">Severity</th>
                    <th className="px-3 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="px-3 py-3">{row.material?.name ?? "-"}</td>
                      <td className="px-3 py-3">{row.plant?.name ?? "-"}</td>
                      <td className="px-3 py-3 text-right">{formatQty(row.currentQuantity)}</td>
                      <td className="px-3 py-3 text-right">{formatQty(row.lowStockThreshold)}</td>
                      <td className="px-3 py-3 text-right">{formatQty(row.shortageQty ?? "0")}</td>
                      <td className="px-3 py-3"><SeverityBadge severity={row.severity ?? "LOW"} /></td>
                      <td className="px-3 py-3">
                        <button className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold" type="button" onClick={() => void updateStockThreshold(row)}>
                          Update Threshold
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-2 p-3 md:hidden">
              {paged.map((row) => (
                <article key={row.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-sm font-semibold text-slate-900">{row.material?.name ?? "-"}</p>
                  <p className="text-xs text-slate-500">{row.plant?.name ?? "-"}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <p>Available: <span className="font-medium">{formatQty(row.currentQuantity)}</span></p>
                    <p>Threshold: <span className="font-medium">{formatQty(row.lowStockThreshold)}</span></p>
                    <p>Shortage: <span className="font-medium">{formatQty(row.shortageQty ?? "0")}</span></p>
                    <p>Severity: <SeverityBadge severity={row.severity ?? "LOW"} /></p>
                  </div>
                  <button className="mt-2 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold" type="button" onClick={() => void updateStockThreshold(row)}>
                    Update Threshold
                  </button>
                </article>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 p-3">
              <p className="text-xs text-slate-600">
                Showing {(safePage - 1) * pageSize + 1} to {Math.min(safePage * pageSize, rows.length)} of {rows.length}
              </p>
              <div className="flex gap-2">
                <button className="rounded-lg border border-slate-300 px-3 py-1 text-sm disabled:opacity-50" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} type="button">Previous</button>
                <button className="rounded-lg border border-slate-300 px-3 py-1 text-sm disabled:opacity-50" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} type="button">Next</button>
              </div>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}

function SeverityBadge({ severity }: { severity: "LOW" | "CRITICAL" | "OUT_OF_STOCK" }) {
  const style =
    severity === "OUT_OF_STOCK"
      ? "border-slate-500 bg-slate-700 text-white"
      : severity === "CRITICAL"
      ? "border-rose-200 bg-rose-100 text-rose-700"
      : "border-amber-200 bg-amber-100 text-amber-700";
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${style}`}>{severity}</span>;
}

function formatQty(value: string | number) {
  return Number(value ?? 0).toFixed(3);
}

