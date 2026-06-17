"use client";

import { useEffect, useMemo, useState } from "react";
import { useProductionLedger } from "@/modules/production/hooks";
import { usePlants } from "@/modules/auth/hooks";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { getErrorMessage } from "@/utils/error";

type LedgerTypeFilter = "ALL" | "PRODUCTION_IN" | "DAMAGE_OUT" | "ADJUSTMENT";

export default function ProductionLedgerPage() {
  const [plantFilter, setPlantFilter] = useState("");
  const [ledgerType, setLedgerType] = useState<LedgerTypeFilter>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const plantsQuery = usePlants();
  const activePlants = plantsQuery.data ?? [];

  useEffect(() => {
    if (!activePlants.length) {
      if (plantFilter) setPlantFilter("");
      return;
    }
    if (!plantFilter || !activePlants.some((plant) => plant.id === plantFilter)) {
      setPlantFilter(activePlants[0].id);
    }
  }, [activePlants, plantFilter]);

  const ledgerQuery = useProductionLedger({
    plantId: plantFilter || undefined,
    ledgerType: ledgerType === "ALL" ? undefined : ledgerType,
    search: search.trim() || undefined,
    page,
    pageSize
  });
  const ledgers = ledgerQuery.data ?? [];
  const isCachedFallback = Boolean(ledgerQuery.isCachedFallback);
  const canGoNext = ledgers.length === pageSize;
  const lastSyncLabel = useMemo(() => {
    if (!ledgerQuery.lastProductionLedgerSyncAt) return "-";
    return new Date(ledgerQuery.lastProductionLedgerSyncAt).toLocaleString();
  }, [ledgerQuery.lastProductionLedgerSyncAt]);

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Production Ledger</h1>
          <p className="mt-1 text-sm text-slate-600">Immutable history of finished goods movements.</p>
        </div>
      </header>

      {isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline/API error. Showing cached ledger entries in read-only mode. Last synced: {lastSyncLabel}
        </div>
      ) : null}

      {ledgerQuery.error && !isCachedFallback ? (
        <ErrorState message={getErrorMessage(ledgerQuery.error, "Unable to load production ledger.")} />
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid gap-2 border-b border-slate-200 p-4 md:grid-cols-4">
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

          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={ledgerType}
            onChange={(e) => {
              setLedgerType(e.target.value as LedgerTypeFilter);
              setPage(1);
            }}
          >
            <option value="ALL">All Movements</option>
            <option value="PRODUCTION_IN">Production In</option>
            <option value="DAMAGE_OUT">Damage Out</option>
            <option value="ADJUSTMENT">Adjustment</option>
          </select>

          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search brick size, actor, notes, or reference"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-2"
          />
        </div>

        {ledgerQuery.isLoading && !ledgers.length ? (
          <div className="p-4">
            <TableSkeleton columns={7} rows={10} />
          </div>
        ) : ledgers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No Ledger Entries"
              description="No production, damage, or adjustment history found for selected filters."
            />
          </div>
        ) : (
          <>
            <div className="space-y-3 p-4 md:hidden">
              {ledgers.map((entry) => (
                <article key={entry.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs text-slate-500">{new Date(entry.createdAt).toLocaleString()}</p>
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                      entry.ledgerType === "PRODUCTION_IN"
                        ? "bg-emerald-100 text-emerald-800"
                        : entry.ledgerType === "DAMAGE_OUT"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}>
                      {entry.ledgerType}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">{entry.brickSize?.name} ({entry.brickSize?.sizeLabel})</p>
                  <p className="mt-1 text-xs text-slate-600">Plant: {entry.plant?.name ?? "-"}</p>
                  <p className="mt-1 text-xs text-slate-600">Actor: {entry.createdByUser?.fullName ?? "-"}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <p className={`text-sm font-bold ${entry.ledgerType === "PRODUCTION_IN" ? "text-emerald-600" : "text-rose-600"}`}>
                      {entry.ledgerType === "PRODUCTION_IN" ? "+" : "-"}
                      {Number(entry.quantity).toLocaleString()}
                    </p>
                    <p className="text-sm font-bold text-slate-900">Bal: {Number(entry.balanceAfter).toLocaleString()}</p>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{getProductionNoteDisplay(entry.notes)}</p>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Ref Type</th>
                    <th className="px-4 py-3">Brick Size</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3 text-right">Quantity</th>
                    <th className="px-4 py-3 text-right">Balance After</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgers.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-900">{new Date(entry.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          entry.ledgerType === "PRODUCTION_IN"
                            ? "bg-emerald-100 text-emerald-800"
                            : entry.ledgerType === "DAMAGE_OUT"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}>
                          {entry.ledgerType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{entry.referenceType}</td>
                      <td className="px-4 py-3 text-slate-900 font-medium">{entry.brickSize?.name} ({entry.brickSize?.sizeLabel})</td>
                      <td className="px-4 py-3 text-slate-700">{entry.createdByUser?.fullName ?? "-"}</td>
                      <td className={`px-4 py-3 text-right font-bold ${entry.ledgerType === "PRODUCTION_IN" ? "text-emerald-600" : "text-rose-600"}`}>
                        {entry.ledgerType === "PRODUCTION_IN" ? "+" : "-"}
                        {Number(entry.quantity).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">{Number(entry.balanceAfter).toLocaleString()}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{getProductionNoteDisplay(entry.notes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {ledgers.length > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200 p-4">
            <p className="text-sm text-slate-600">Page {page}</p>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
              >
                Previous
              </button>
              <button
                disabled={!canGoNext}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function getProductionNoteDisplay(notes?: string | null) {
  const raw = notes?.trim();
  if (!raw) return "-";

  const cleaned = raw
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "")
    .replace(/\b[a-f0-9]{24,}\b/gi, "")
    .replace(/\b(?:sale|production|purchase|adjustment|payment|transaction|reference|internal|database|db)\s+id:?\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.:;])/g, "$1")
    .trim();

  if (!cleaned) return "-";
  if (/^(sale completed|production completed|adjustment completed)$/i.test(cleaned)) return "-";
  return cleaned;
}
