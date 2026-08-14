"use client";

import Link from "next/link";
import React, { ReactNode, useEffect, useMemo, useState } from "react";
import {
  Boxes,
  ChevronDown,
  Download,
  Eye,
  Filter,
  IndianRupee,
  LayoutGrid,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Table as TableIcon,
  TriangleAlert,
  WifiOff
} from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import type { MaterialLedgerEntryDto, MaterialStockDto } from "@/modules/inventory/api";
import { useInventoryOfflineSync, useLedger, useLowStock, usePurchases, useStockSummary, useStocks, useUpdateLowStockThreshold, useUpdateMaterialRate } from "@/modules/inventory/hooks";
import { useInventoryStore } from "@/modules/inventory/store";
import { usePlants } from "@/modules/auth/hooks";
import { getErrorMessage } from "@/utils/error";
import { useMaterials } from "@/modules/master-data/hooks";
import { useMasterCacheStore } from "@/modules/master-data/store";

type StockState = "ALL" | "HEALTHY" | "LOW" | "CRITICAL" | "OUT_OF_STOCK";

type Row = {
  stock: MaterialStockDto;
  quantity: number;
  threshold: number;
  shortageQty: number;
  status: Exclude<StockState, "ALL">;
  rate: number | null;
  totalValue: number;
};

export default function InventoryDashboardPage() {
  useInventoryOfflineSync();

  const [search, setSearch] = useState("");
  const [plantFilter, setPlantFilter] = useState("");
  const [lowStockFilter, setLowStockFilter] = useState<StockState>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedRow, setSelectedRow] = useState<Row | null>(null);
  const [editingRateRow, setEditingRateRow] = useState<Row | null>(null);
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  const updateRateMutation = useUpdateMaterialRate();

  const plantsQuery = usePlants();
  const materialsQuery = useMaterials();
  const plants = plantsQuery.data ?? [];
  const firstPlantId = plants[0]?.id ?? "";
  const effectivePlantFilter = plantFilter || firstPlantId;
  const stocks = useStocks({ plantId: effectivePlantFilter || undefined });
  const summary = useStockSummary({ plantId: effectivePlantFilter || undefined });
  const purchases = usePurchases({ page: 1, pageSize: 100 });
  const lowStock = useLowStock({ plantId: effectivePlantFilter || undefined });

  const queue = useInventoryStore((s) => s.purchaseQueue);
  const adjustmentQueue = useInventoryStore((s) => s.adjustmentQueue);
  const setPurchaseQueue = useInventoryStore((s) => s.setPurchaseQueue);
  const setAdjustmentQueue = useInventoryStore((s) => s.setAdjustmentQueue);
  const cachedStocks = useInventoryStore((s) => s.cachedStocks);
  const lastSyncAt = useInventoryStore((s) => s.lastSyncAt);
  const lastSyncSuccessAt = useInventoryStore((s) => s.lastSyncSuccessAt);
  const syncHealth = useInventoryStore((s) => s.syncHealth);
  const updateThreshold = useUpdateLowStockThreshold();
  const cachedMaster = useMasterCacheStore((s) => s.snapshot);

  useEffect(() => {
    if (!plants.length) {
      if (plantFilter) setPlantFilter("");
      return;
    }
    if (!plantFilter || !plants.some((plant) => plant.id === plantFilter)) {
      setPlantFilter(firstPlantId);
    }
  }, [firstPlantId, plantFilter, plants]);

  const retryFailedQueueItems = () => {
    setPurchaseQueue(queue.map((item) => (item.meta.state === "failed" ? { ...item, meta: { ...item.meta, state: "pending", lastError: null } } : item)));
    setAdjustmentQueue(adjustmentQueue.map((item) => (item.meta.state === "failed" ? { ...item, meta: { ...item.meta, state: "pending", lastError: null } } : item)));
  };

  const queueStats = useMemo(() => {
    const all = [...queue, ...adjustmentQueue];
    return {
      pending: all.filter((item) => item.meta.state === "pending").length,
      syncing: all.filter((item) => item.meta.state === "syncing").length,
      failed: all.filter((item) => item.meta.state === "failed").length,
      total: all.length
    };
  }, [queue, adjustmentQueue]);

  const liveStocks = stocks.data ?? [];
  const stockList = liveStocks.length > 0 ? liveStocks : cachedStocks;
  const isOfflineFallback = !stocks.data && Boolean(stocks.error) && cachedStocks.length > 0;
  const materials = materialsQuery.data ?? cachedMaster?.materials ?? [];
  const activeMaterials = materials.filter((material) => material.status === "ACTIVE");

  const latestRateByMaterial = useMemo(() => {
    const map = new Map<string, { rate: number; at: number }>();
    for (const purchase of purchases.data ?? []) {
      const qty = Number(purchase.quantity ?? 0);
      const total = Number(purchase.totalAmount ?? 0);
      if (!purchase.materialId || !(qty > 0) || !(total >= 0)) continue;
      const rate = total / qty;
      const at = new Date(purchase.purchaseDate).getTime();
      const prev = map.get(purchase.materialId);
      if (!prev || at > prev.at) map.set(purchase.materialId, { rate, at });
    }
    return map;
  }, [purchases.data]);

  const completeStockList = useMemo(() => {
    const byMaterial = new Map(stockList.map((stock) => [stock.materialId, stock]));
    const selectedPlantName = plants.find((plant) => plant.id === effectivePlantFilter)?.name;
    const syntheticStocks: MaterialStockDto[] = activeMaterials
      .filter((material) => !byMaterial.has(material.id))
      .map((material) => ({
        id: `synthetic-${effectivePlantFilter || "UNASSIGNED"}-${material.id}`,
        plantId: effectivePlantFilter || "UNASSIGNED",
        materialId: material.id,
        currentQuantity: "0",
        lowStockThreshold: "0",
        unit: material.unit
          ? { id: material.unit.id, name: material.unit.name, code: material.unit.code }
          : undefined,
        material: { id: material.id, name: material.name, unit: material.unit ? { id: material.unit.id, name: material.unit.name, code: material.unit.code } : undefined },
        plant: selectedPlantName ? { id: effectivePlantFilter, name: selectedPlantName } : undefined
      }));
    return [...stockList, ...syntheticStocks];
  }, [activeMaterials, effectivePlantFilter, plants, stockList]);

  const rows = useMemo<Row[]>(() => {
    return completeStockList.map((stock) => {
      const quantity = Number(stock.currentQuantity ?? 0);
      const threshold = Number(stock.lowStockThreshold ?? 0);
      const ratio = threshold > 0 ? quantity / threshold : Number.POSITIVE_INFINITY;
      const status: Row["status"] =
        quantity <= 0 ? "OUT_OF_STOCK" : threshold > 0 && ratio <= 0.25 ? "CRITICAL" : threshold > quantity ? "LOW" : "HEALTHY";
      const shortageQty = Math.max(threshold - quantity, 0);
      const rate = stock.unitRate !== null && stock.unitRate !== undefined
        ? Number(stock.unitRate)
        : (latestRateByMaterial.get(stock.materialId)?.rate ?? null);
      const totalValue = rate == null ? 0 : quantity * rate;
      return { stock, quantity, threshold, shortageQty, status, rate, totalValue };
    });
  }, [completeStockList, latestRateByMaterial]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (lowStockFilter !== "ALL" && row.status !== lowStockFilter) return false;
      if (!q) return true;
      return [
        row.stock.material?.name ?? "",
        row.stock.plant?.name ?? "",
        row.stock.unit?.code ?? ""
      ].some((text) => text.toLowerCase().includes(q));
    });
  }, [rows, search, lowStockFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const totalInventoryValue = useMemo(() => rows.reduce((acc, row) => acc + row.totalValue, 0), [rows]);
  const lowStockCount = lowStock.data?.length ?? rows.filter((row) => row.status === "LOW" || row.status === "CRITICAL" || row.status === "OUT_OF_STOCK").length;

  const detailLedger = useLedger(
    selectedRow
      ? {
        plantId: selectedRow.stock.plantId,
        materialId: selectedRow.stock.materialId,
        page: 1,
        pageSize: 10
      }
      : undefined
  );

  const filteredPurchasesForDetails = useMemo(
    () =>
      selectedRow
        ? (purchases.data ?? []).filter(
          (purchase) => purchase.materialId === selectedRow.stock.materialId && purchase.plantId === selectedRow.stock.plantId
        )
        : [],
    [purchases.data, selectedRow]
  );

  const exportRows = () => {
    const headers = ["Material", "Plant", "Unit", "Available Qty", "Rate", "Total Value", "Status"];
    const lines = filtered.map((row) => {
      return [
        row.stock.material?.name ?? "-",
        row.stock.plant?.name ?? "-",
        row.stock.unit?.code ?? "-",
        formatQuantity(row.quantity),
        row.rate == null ? "-" : formatCurrency(row.rate),
        row.rate == null ? "-" : formatCurrency(row.totalValue),
        statusLabel(row.status)
      ];
    });
    const csv = [headers, ...lines].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch("");
    setPlantFilter(firstPlantId);
    setLowStockFilter("ALL");
    setPage(1);
  };

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Inventory</h1>
          <p className="mt-1 text-sm text-slate-600">Track current material stock across plants</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <button className="onboard-btn-secondary inline-flex h-11 items-center gap-2 px-4" onClick={exportRows} type="button">
            <Download className="h-4 w-4" /> Export
          </button>
          <Link className="onboard-btn-primary inline-flex h-11 items-center gap-2 px-4" href="/dashboard/material-purchases">
            <Plus className="h-4 w-4" /> Add Purchase
          </Link>
        </div>
      </header>

      {(stocks.error && !isOfflineFallback) || summary.error || lowStock.error ? (
        <ErrorState message={getErrorMessage(stocks.error ?? summary.error ?? lowStock.error, "Unable to load inventory dashboard data.")} />
      ) : null}

      {isOfflineFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You are viewing cached inventory because the latest sync failed or internet is unavailable.
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stocks.isLoading && !stockList.length ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            <KpiCard
              icon={<Boxes className="h-5 w-5 text-blue-600" />}
              label="Total Materials"
              value={String(rows.length)}
              note="Active materials"
              accentColor="bg-blue-600"
              valueClassName="text-purple-950 font-bold"
              bgClass="bg-blue-50/20"
            />
            <KpiCard
              icon={<IndianRupee className="h-5 w-5 text-emerald-600" />}
              label="Total Inventory Value"
              value={formatCurrency(totalInventoryValue)}
              note="At current rates"
              accentColor="bg-emerald-600"
              valueClassName="text-emerald-700 font-mono"
              bgClass="bg-emerald-50/30"
            />
            <KpiCard
              icon={<TriangleAlert className="h-5 w-5 text-amber-600" />}
              label="Low Stock Items"
              value={String(lowStockCount)}
              note="Require attention"
              accentColor="bg-amber-600"
              valueClassName="text-amber-800 font-mono"
              bgClass="bg-amber-50/25"
            />
            <KpiCard
              icon={<WifiOff className="h-5 w-5 text-violet-600" />}
              label="Offline Queue"
              value={String(queue.length)}
              note={queue.length ? "Pending sync" : "All synced"}
              accentColor="bg-violet-600"
              valueClassName="text-violet-950 font-bold"
              bgClass="bg-violet-50/25"
            />
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Filter Inventory Stock
            </span>
            <div className="w-full sm:w-auto h-10 p-1 bg-slate-100/90 rounded-xl border border-slate-200 flex items-center flex-shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("CARD")}
                className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  viewMode === "CARD"
                    ? "bg-white text-[#7A1F2B] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("TABLE")}
                className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  viewMode === "TABLE"
                    ? "bg-white text-[#7A1F2B] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" />
                <span>Table</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(210px,260px)_minmax(180px,220px)_64px_64px]">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                className="w-full pl-9"
                placeholder="Search materials..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="relative min-w-0">
              <select
                className="h-12 w-full appearance-none truncate whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 pr-10 text-sm font-medium text-slate-900 outline-none transition focus:border-slate-400"
                value={effectivePlantFilter}
                disabled={!plants.length}
                onChange={(event) => {
                  setPlantFilter(event.target.value);
                  setPage(1);
                }}
              >
                {plants.length ? (
                  plants.map((plant) => (
                    <option key={plant.id} value={plant.id}>
                      {plant.name}
                    </option>
                  ))
                ) : (
                  <option value="">No plants available</option>
                )}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            </label>
            <label className="relative min-w-0">
              <select
                className="h-12 w-full appearance-none truncate whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 pr-10 text-sm font-medium text-slate-900 outline-none transition focus:border-slate-400"
                value={lowStockFilter}
                onChange={(event) => {
                  setLowStockFilter(event.target.value as StockState);
                  setPage(1);
                }}
              >
                <option value="ALL">Low Stock: All</option>
                <option value="HEALTHY">Healthy</option>
                <option value="LOW">Low Stock</option>
                <option value="CRITICAL">Critical</option>
                <option value="OUT_OF_STOCK">Out of Stock</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            </label>
            <button className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-slate-300 text-slate-700 sm:w-auto" onClick={resetFilters} type="button">
              <Filter className="h-4 w-4" />
            </button>
            <button
              aria-label="Refresh"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-slate-300 text-slate-700 sm:w-auto"
              onClick={() => {
                void stocks.refetch();
                void summary.refetch();
                void lowStock.refetch();
              }}
              type="button"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          {queueStats.total > 0 ? (
            <div className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800">
              {queueStats.total} inventory operation(s) queued. Pending: {queueStats.pending}, Syncing: {queueStats.syncing}, Failed: {queueStats.failed}.
            </div>
          ) : null}
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            Sync Health: <span className="font-semibold">{syncHealth}</span> | Last Sync Attempt: {lastSyncAt ? formatDateTime(lastSyncAt) : "-"} | Last Successful Sync:{" "}
            {lastSyncSuccessAt ? formatDateTime(lastSyncSuccessAt) : "-"}
          </div>
          {queueStats.failed > 0 ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              <div className="flex items-center justify-between gap-2">
                <span>{queueStats.failed} queued item(s) failed. Review and retry.</span>
                <button className="rounded-lg border border-rose-300 px-2 py-1 text-xs font-semibold" type="button" onClick={retryFailedQueueItems}>
                  Retry Failed
                </button>
              </div>
              <div className="mt-2 space-y-1 text-xs">
                {[...queue, ...adjustmentQueue]
                  .filter((item) => item.meta.state === "failed")
                  .slice(0, 5)
                  .map((item) => (
                    <p key={item.localId}>
                      {item.localId.slice(0, 8)}: {item.meta.lastError ?? "Sync failed"}
                    </p>
                  ))}
              </div>
            </div>
          ) : null}
        </div>

        {stocks.isLoading && !stockList.length ? (
          <div className="p-4">
            <TableSkeleton rows={8} columns={9} />
          </div>
        ) : null}

        {!stocks.isLoading && filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={search || lowStockFilter !== "ALL" ? "No inventory matches these filters" : "No inventory available yet"}
              description={search || lowStockFilter !== "ALL" ? "Try adjusting search or filter settings." : "Inventory will appear after your first material purchase or adjustment."}
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          </div>
        ) : null}

        {!stocks.isLoading && filtered.length > 0 ? (
          <>
            {viewMode === "CARD" ? (
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pagedRows.map((row) => {
                    const accentColor =
                      row.status === "HEALTHY"
                        ? "bg-emerald-600"
                        : row.status === "LOW"
                        ? "bg-amber-600"
                        : row.status === "CRITICAL"
                        ? "bg-rose-600"
                        : "bg-slate-700";

                    return (
                      <article
                        key={row.stock.id}
                        className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 pl-6 pb-5 shadow-sm hover:shadow-md transition space-y-4"
                      >
                        <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} />

                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 text-base truncate">{row.stock.material?.name ?? "-"}</h3>
                            <p className="mt-0.5 text-xs font-medium text-slate-500 truncate">{row.stock.plant?.name ?? "-"}</p>
                          </div>
                          <StatusBadge status={row.status} />
                        </div>

                        {/* Details Grid */}
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">Available Qty</span>
                            <span className="font-extrabold text-slate-900 mt-0.5 block font-mono text-sm">
                              {formatQuantity(row.quantity)} {row.stock.unit?.code ?? ""}
                            </span>
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">Unit Rate</span>
                            <span className="font-bold text-slate-900 mt-0.5 block font-mono text-xs">
                              {row.rate == null ? "-" : formatCurrency(row.rate)}
                            </span>
                          </div>
                          <div className="bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200/80">
                            <span className="text-emerald-700 text-[11px] block font-bold uppercase tracking-wider">Total Value</span>
                            <span className="font-extrabold text-emerald-800 mt-0.5 block font-mono text-xs">
                              {row.rate == null ? "-" : formatCurrency(row.totalValue)}
                            </span>
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">Threshold / Shortage</span>
                            <span className="font-semibold text-slate-800 mt-0.5 block text-xs">
                              Min: {formatQuantity(row.threshold)}
                            </span>
                            {row.shortageQty > 0 ? (
                              <span className="text-rose-600 font-bold text-[11px] block truncate">Shortage: {formatQuantity(row.shortageQty)}</span>
                            ) : null}
                          </div>
                        </div>

                        {/* Actions Footer */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                          <button
                            className="flex-1 min-w-[70px] rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                            onClick={() => setSelectedRow(row)}
                            type="button"
                          >
                            <Eye className="mr-1 inline h-3.5 w-3.5" /> View
                          </button>
                          <button
                            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50 hover:bg-slate-50 transition"
                            onClick={() => setEditingRateRow(row)}
                            disabled={row.stock.id.startsWith("synthetic-")}
                            title={row.stock.id.startsWith("synthetic-") ? "Set rate by recording a purchase/adjustment first" : undefined}
                            type="button"
                          >
                            Edit Rate
                          </button>
                          <Link
                            className="rounded-xl border border-slate-300 px-3 py-2 text-center text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                            href={`/dashboard/material-ledger?materialId=${encodeURIComponent(row.stock.materialId)}&plantId=${encodeURIComponent(row.stock.plantId)}`}
                          >
                            Ledger
                          </Link>
                          <Link
                            className="rounded-xl border border-slate-300 px-3 py-2 text-center text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                            href="/dashboard/material-adjustments"
                          >
                            Adjust
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                    <tr>
                      <th className="px-4 py-3">Material</th>
                      <th className="px-4 py-3">Plant</th>
                      <th className="px-4 py-3">Unit</th>
                      <th className="px-4 py-3 text-right">Available Qty</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                      <th className="px-4 py-3 text-right">Total Value</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRows.map((row) => {
                      return (
                        <tr key={row.stock.id} className="border-t border-slate-100 hover:bg-slate-50/70 transition">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{row.stock.material?.name ?? "-"}</p>
                            <p className="text-xs text-slate-500">Threshold: {formatQuantity(row.threshold)} | Shortage: {formatQuantity(row.shortageQty)}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{row.stock.plant?.name ?? "-"}</td>
                          <td className="px-4 py-3 text-slate-700">{row.stock.unit?.code ?? "-"}</td>
                          <td className="px-4 py-3 text-right font-semibold font-mono text-slate-900">{formatQuantity(row.quantity)}</td>
                          <td className="px-4 py-3 text-right text-slate-700">{row.rate == null ? "-" : formatCurrency(row.rate)}</td>
                          <td className="px-4 py-3 text-right font-semibold font-mono text-slate-900">{row.rate == null ? "-" : formatCurrency(row.totalValue)}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={row.status} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700" onClick={() => setSelectedRow(row)} type="button">
                                <Eye className="mr-1 inline h-3.5 w-3.5" /> View
                              </button>
                              <button
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50"
                                onClick={() => setEditingRateRow(row)}
                                disabled={row.stock.id.startsWith("synthetic-")}
                                title={row.stock.id.startsWith("synthetic-") ? "Set rate by recording a purchase/adjustment first" : undefined}
                                type="button"
                              >
                                Edit Rate
                              </button>
                              <button
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                                onClick={() => {
                                  const next = window.prompt("Enter low stock threshold", String(row.threshold));
                                  if (next == null) return;
                                  const parsed = Number(next);
                                  if (!Number.isFinite(parsed) || parsed < 0) return;
                                  void updateThreshold.mutateAsync({ stockId: row.stock.id, lowStockThreshold: parsed });
                                }}
                                type="button"
                              >
                                Threshold
                              </button>
                              <Link
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                                href={`/dashboard/material-ledger?materialId=${encodeURIComponent(row.stock.materialId)}&plantId=${encodeURIComponent(row.stock.plantId)}`}
                              >
                                Ledger
                              </Link>
                              <Link className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700" href="/dashboard/material-adjustments">
                                Adjust
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-4">
              <p className="text-sm text-slate-600">
                Showing {(safePage - 1) * pageSize + 1} to {Math.min(safePage * pageSize, filtered.length)} of {filtered.length} materials
              </p>
              <div className="flex items-center gap-2">
                <select
                  className="h-10"
                  value={String(pageSize)}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {[10, 20, 50].map((size) => (
                    <option key={size} value={size}>
                      {size} / page
                    </option>
                  ))}
                </select>
                <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={safePage <= 1} onClick={() => setPage((prev) => Math.max(1, prev - 1))} type="button">Previous</button>
                <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={safePage >= totalPages} onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))} type="button">Next</button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      <InventoryDetailsDrawer
        row={selectedRow}
        onClose={() => setSelectedRow(null)}
        movements={detailLedger.data ?? []}
        movementsLoading={detailLedger.isLoading}
        movementsError={detailLedger.error ? getErrorMessage(detailLedger.error, "Unable to load inventory movements.") : null}
        recentPurchases={filteredPurchasesForDetails}
      />

      <EditRateModal
        row={editingRateRow}
        onClose={() => setEditingRateRow(null)}
        onConfirm={async (payload) => {
          await updateRateMutation.mutateAsync(payload);
        }}
        isProcessing={updateRateMutation.isPending}
      />
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  note,
  accentColor = "",
  valueClassName = "text-slate-900",
  bgClass = "bg-white"
}: {
  icon: ReactNode;
  label: string;
  value: string;
  note: string;
  accentColor?: string;
  valueClassName?: string;
  bgClass?: string;
}) {
  return (
    <article className={`relative overflow-hidden rounded-2xl border border-slate-200 ${bgClass} p-6 pl-7 min-h-[124px] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-3`}>
      {accentColor ? <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} /> : null}
      <div className="flex items-center gap-3.5">
        <div className="rounded-2xl bg-white/90 p-3 shadow-sm flex-shrink-0 border border-slate-100">{icon}</div>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 truncate">{label}</p>
          <p className={`text-2xl sm:text-3xl font-extrabold tracking-tight truncate mt-0.5 ${valueClassName}`}>{value}</p>
        </div>
      </div>
      <p className="text-xs text-slate-500 font-medium truncate pt-1 border-t border-slate-100/60">{note}</p>
    </article>
  );
}

function StatusBadge({ status }: { status: Exclude<StockState, "ALL"> }) {
  const styles =
    status === "HEALTHY"
      ? "border-emerald-200 bg-emerald-100 text-emerald-700"
      : status === "LOW"
        ? "border-amber-200 bg-amber-100 text-amber-700"
        : status === "CRITICAL"
          ? "border-rose-200 bg-rose-100 text-rose-700"
          : "border-slate-500 bg-slate-700 text-white";
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${styles}`}>{statusLabel(status)}</span>;
}

function InventoryDetailsDrawer({
  row,
  onClose,
  movements,
  movementsLoading,
  movementsError,
  recentPurchases
}: {
  row: Row | null;
  onClose: () => void;
  movements: MaterialLedgerEntryDto[];
  movementsLoading: boolean;
  movementsError: string | null;
  recentPurchases: Array<{ id: string; purchaseDate: string; quantity: string; totalAmount: string; paymentStatus: string; dueAmount: string }>;
}) {
  if (!row) return null;

  return (
    <div aria-modal="true" className="fixed inset-0 z-40 flex justify-end bg-slate-950/40" role="dialog">
      <section className="h-full w-full max-w-lg overflow-y-auto bg-white p-4 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Inventory Details</h3>
            <p className="text-sm text-slate-600">{row.stock.material?.name ?? "-"} • {row.stock.plant?.name ?? "-"}</p>
          </div>
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={onClose} type="button">Close</button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Metric label="Available Qty" value={`${formatQuantity(row.quantity)} ${row.stock.unit?.code ?? ""}`.trim()} />
            <Metric label="Status" value={statusLabel(row.status)} tone={row.status === "HEALTHY" ? "ok" : row.status === "LOW" ? "warn" : "danger"} />
            <Metric label="Rate" value={row.rate == null ? "-" : formatCurrency(row.rate)} />
            <Metric label="Total Value" value={row.rate == null ? "-" : formatCurrency(row.totalValue)} />
            <Metric label="Low Stock Threshold" value={formatQuantity(row.threshold)} />
            <Metric label="Last Updated" value={formatDateTime(readStockTimestamp(row.stock))} />
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-sm font-semibold text-slate-900">Recent Inventory Movements</p>
            {movementsError ? <p className="mt-2 text-xs text-rose-600">{movementsError}</p> : null}
            {movementsLoading ? <p className="mt-2 text-xs text-slate-500">Loading movements...</p> : null}
            {!movementsLoading && movements.length === 0 ? <p className="mt-2 text-xs text-slate-500">No movement history available.</p> : null}
            {!movementsLoading && movements.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {movements.slice(0, 6).map((entry) => (
                  <li key={entry.id} className="rounded-lg border border-slate-100 bg-slate-50 px-2 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">{entry.ledgerType}</p>
                      <p className="text-xs text-slate-500">{formatDateTime(entry.createdAt)}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-700">Qty: {formatQuantity(Number(entry.quantity ?? 0))} | Balance: {formatQuantity(Number(entry.balanceAfter ?? 0))}</p>
                    <p className="mt-1 text-xs text-slate-500">{entry.notes || "No notes"}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-sm font-semibold text-slate-900">Recent Purchases</p>
            {recentPurchases.length === 0 ? <p className="mt-2 text-xs text-slate-500">No recent purchases for this material in the selected plant.</p> : null}
            {recentPurchases.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {recentPurchases.slice(0, 6).map((purchase) => (
                  <li key={purchase.id} className="rounded-lg border border-slate-100 bg-slate-50 px-2 py-2 text-xs">
                    <p className="font-semibold text-slate-900">{formatDateTime(purchase.purchaseDate)} • {purchase.paymentStatus}</p>
                    <p className="mt-1 text-slate-700">Qty: {formatQuantity(Number(purchase.quantity ?? 0))} | Total: {formatCurrency(Number(purchase.totalAmount ?? 0))}</p>
                    <p className="mt-1 text-slate-500">Due: {formatCurrency(Number(purchase.dueAmount ?? 0))}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <div className="grid grid-cols-3 gap-2">
            <Link className="rounded-xl border border-slate-300 px-2 py-2 text-center text-xs font-semibold text-slate-700" href={`/dashboard/material-ledger?materialId=${encodeURIComponent(row.stock.materialId)}&plantId=${encodeURIComponent(row.stock.plantId)}`}>View Ledger</Link>
            <Link className="rounded-xl border border-slate-300 px-2 py-2 text-center text-xs font-semibold text-slate-700" href="/dashboard/material-adjustments">Adjust Stock</Link>
            <Link className="rounded-xl border border-slate-300 px-2 py-2 text-center text-xs font-semibold text-slate-700" href="/dashboard/material-purchases">View History</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "ok" | "warn" | "danger" }) {
  const toneClass = tone === "ok" ? "text-emerald-700" : tone === "warn" ? "text-amber-700" : tone === "danger" ? "text-rose-700" : "text-slate-900";
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className={`text-sm font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

function statusLabel(status: Exclude<StockState, "ALL">) {
  if (status === "HEALTHY") return "Healthy";
  if (status === "LOW") return "Low Stock";
  if (status === "CRITICAL") return "Critical";
  return "Out of Stock";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0);
}

function formatQuantity(value: number) {
  if (!Number.isFinite(value)) return "-";
  return new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(value);
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

function readStockTimestamp(stock: MaterialStockDto) {
  const withTimestamps = stock as MaterialStockDto & { updatedAt?: string; createdAt?: string };
  return withTimestamps.updatedAt ?? withTimestamps.createdAt ?? new Date().toISOString();
}

interface EditRateModalProps {
  row: Row | null;
  onClose: () => void;
  onConfirm: (payload: { stockId: string; unitRate: number; reason: string }) => Promise<void>;
  isProcessing: boolean;
}

function EditRateModal({ row, onClose, onConfirm, isProcessing }: EditRateModalProps) {
  const [newRateStr, setNewRateStr] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (row) {
      const currentRate = row.rate ?? 0;
      setNewRateStr(currentRate > 0 ? String(currentRate) : "");
      setReason("");
      setError(null);
    }
  }, [row]);

  if (!row) return null;

  const qty = row.quantity;
  const currentRate = row.rate ?? 0;
  const currentVal = qty * currentRate;

  const newRate = newRateStr.trim() !== "" ? Number(newRateStr) : 0;
  const updatedVal = Number.isFinite(newRate) && newRate >= 0 ? qty * newRate : 0;

  const isSubmitDisabled =
    newRateStr.trim() === "" ||
    Number.isNaN(newRate) ||
    newRate < 0 ||
    !reason.trim() ||
    isProcessing;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitDisabled) return;
    setError(null);
    try {
      await onConfirm({
        stockId: row.stock.id,
        unitRate: newRate,
        reason: reason.trim()
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update material rate."));
    }
  };

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
    >
      <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-900">Edit Material Rate</h3>
          <button
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
            onClick={onClose}
            disabled={isProcessing}
            type="button"
          >
            <span className="sr-only">Close</span>
            &times;
          </button>
        </div>

        {error ? (
          <div className="mt-3">
            <ErrorState message={error} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-100 bg-slate-50/50 p-4 text-xs md:text-sm">
            <div>
              <p className="font-medium text-slate-500">Material</p>
              <p className="font-semibold text-slate-900">{row.stock.material?.name ?? "-"}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500">Available Quantity</p>
              <p className="font-semibold text-slate-900">
                {formatQuantity(qty)} {row.stock.unit?.code ?? ""}
              </p>
            </div>
            <div>
              <p className="font-medium text-slate-500">Plant</p>
              <p className="font-semibold text-slate-900">{row.stock.plant?.name ?? "-"}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500">Unit</p>
              <p className="font-semibold text-slate-900">{row.stock.unit?.code ?? "-"}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Current Rate (₹)
              </span>
              <input
                type="text"
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-100 p-3 text-sm text-slate-600 outline-none font-medium"
                value={currentRate > 0 ? currentRate.toFixed(2) : "-"}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-750 uppercase tracking-wider">
                New Rate (₹) <span className="text-rose-500">*</span>
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className="w-full rounded-xl border border-slate-350 p-3 text-sm focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C] outline-none transition"
                placeholder="0.00"
                value={newRateStr}
                onChange={(e) => {
                  setNewRateStr(e.target.value);
                }}
                disabled={isProcessing}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-150 bg-slate-50 p-3 text-xs md:text-sm">
              <p className="font-medium text-slate-500">Current Inventory Value (₹)</p>
              <p className="mt-1 font-semibold text-slate-900">{formatCurrency(currentVal)}</p>
            </div>
            <div className="rounded-xl border border-slate-150 bg-slate-50 p-3 text-xs md:text-sm">
              <p className="font-medium text-slate-500">Updated Inventory Value (₹)</p>
              <p className="mt-1 font-bold text-emerald-600">{formatCurrency(updatedVal)}</p>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Reason for Rate Change <span className="text-rose-500">*</span>
            </span>
            <textarea
              className="w-full min-h-[80px] rounded-xl border border-slate-300 p-3 text-sm focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C] outline-none resize-none"
              placeholder="e.g. Supplier price revision (required)..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isProcessing}
              maxLength={200}
            />
            <p className="text-right text-[10px] text-slate-400">
              {reason.length}/200
            </p>
          </label>

          <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-blue-700 flex items-start gap-2">
            <span className="mt-0.5 font-bold">ℹ</span>
            <p>
              This will update the current rate and inventory value only. Historical purchase and consumption records will remain unchanged.
            </p>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              className="onboard-btn-secondary h-11 px-4 py-2"
              onClick={onClose}
              disabled={isProcessing}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C2410C] px-5 h-11 text-sm font-semibold text-white hover:bg-[#9A3412] disabled:opacity-50 transition"
              type="submit"
              disabled={isSubmitDisabled}
            >
              {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isProcessing ? "Updating..." : "Update Rate"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
