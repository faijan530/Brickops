"use client";

import { useEffect, useState } from "react";
import { useFinishedStock } from "@/modules/production/hooks";
import { usePlants } from "@/modules/auth/hooks";
import { ArrowLeft, Boxes, Filter, Search } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { getErrorMessage } from "@/utils/error";

export default function FinishedStockPage() {
  const [plantFilter, setPlantFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  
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
  
  const stockQuery = useFinishedStock({ plantId: plantFilter || undefined, search: search || undefined, page, pageSize });
  const stocks = stockQuery.data ?? [];
  const totalAvailable = stocks.reduce((acc, stock) => acc + Number(stock.availableQuantity), 0);
  const totalDamaged = stocks.reduce((acc, stock) => acc + Number(stock.damagedQuantity), 0);

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Finished Goods Inventory</h1>
          <p className="mt-1 text-sm text-slate-600">Track available and damaged stock of produced bricks.</p>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-100 p-3"><Boxes className="h-5 w-5 text-emerald-600" /></div>
            <div>
              <p className="text-sm text-emerald-800">Total Available Stock</p>
              <p className="text-3xl font-semibold text-emerald-900">{totalAvailable.toLocaleString()}</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-emerald-700">Bricks ready for sale</p>
        </article>
        
        <article className="rounded-2xl border border-rose-200 bg-rose-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-rose-100 p-3"><Boxes className="h-5 w-5 text-rose-600" /></div>
            <div>
              <p className="text-sm text-rose-800">Total Damaged Stock</p>
              <p className="text-3xl font-semibold text-rose-900">{totalDamaged.toLocaleString()}</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-rose-700">Accumulated damaged/broken bricks</p>
        </article>
      </section>

      {stockQuery.error && (
        <ErrorState message={getErrorMessage(stockQuery.error, "Unable to load finished stock data.")} />
      )}
      {stockQuery.isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline mode: showing cached finished stock. Last synced at {stockQuery.lastFinishedStockSyncAt ? new Date(stockQuery.lastFinishedStockSyncAt).toLocaleString() : "unknown"}.
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-grow sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
                placeholder="Search by size or plant..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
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
          </div>
        </div>

        {stockQuery.isLoading ? (
          <div className="p-4">
            <TableSkeleton columns={4} rows={5} />
          </div>
        ) : stocks.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No Finished Stock"
              description="No finished bricks available matching the criteria."
            />
          </div>
        ) : (
          <>
          <div className="space-y-3 p-4 md:hidden">
            {stocks.map((stock) => {
              const available = Number(stock.availableQuantity);
              const damaged = Number(stock.damagedQuantity);
              const lowStock = available <= 200;
              return (
                <article key={stock.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{stock.brickSize?.name} <span className="text-xs text-slate-500">({stock.brickSize?.sizeLabel})</span></p>
                      <p className="text-xs text-slate-600">{stock.plant?.name}</p>
                    </div>
                    {lowStock ? <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">Low stock</span> : null}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-lg bg-emerald-50 p-2">
                      <p className="text-xs text-emerald-800">Available</p>
                      <p className="font-semibold text-emerald-700">{available.toLocaleString()}</p>
                    </div>
                    <div className="rounded-lg bg-rose-50 p-2">
                      <p className="text-xs text-rose-800">Damaged</p>
                      <p className="font-semibold text-rose-700">{damaged.toLocaleString()}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                <tr>
                  <th className="px-4 py-3">Brick Size</th>
                  <th className="px-4 py-3">Plant</th>
                  <th className="px-4 py-3 text-right">Available Qty</th>
                  <th className="px-4 py-3 text-right">Damaged Qty</th>
                  <th className="px-4 py-3 text-right">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stocks.map((stock) => (
                  <tr key={stock.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{stock.brickSize?.name}</p>
                      <p className="text-xs text-slate-500">{stock.brickSize?.sizeLabel}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{stock.plant?.name}</td>
                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                      <div className="inline-flex items-center gap-2">
                        {Number(stock.availableQuantity).toLocaleString()}
                        {Number(stock.availableQuantity) <= 200 ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Low</span> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-rose-700">
                      {Number(stock.damagedQuantity).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">
                      {new Date(stock.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {stocks.length > 0 && (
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
                disabled={stocks.length < pageSize}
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

