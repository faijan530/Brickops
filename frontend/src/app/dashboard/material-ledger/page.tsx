"use client";

import Link from "next/link";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Calendar, ChevronDown, Download, Eye, Filter, Plus, Search, ShieldAlert, SlidersHorizontal, Wrench } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import type { MaterialLedgerEntryDto, MaterialLedgerType } from "@/modules/inventory/api";
import { useLedger } from "@/modules/inventory/hooks";
import { useInventoryStore } from "@/modules/inventory/store";
import { useMaterials } from "@/modules/master-data/hooks";
import { usePlants } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

type LedgerTypeFilter = "" | "PURCHASE_IN" | "PRODUCTION_OUT" | "ADJUSTMENT" | "DAMAGE";
type ReferenceFilter = "" | "PURCHASE" | "ADJUSTMENT" | "PRODUCTION" | "PAYMENT";

export default function MaterialLedgerPage() {
  const searchParams = useSearchParams();
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const initialPlantId = searchParams.get("plantId") ?? "";
  const initialMaterialId = searchParams.get("materialId") ?? "";

  const [search, setSearch] = useState("");
  const [plantId, setPlantId] = useState(initialPlantId);
  const [materialId, setMaterialId] = useState(initialMaterialId);
  const [ledgerType, setLedgerType] = useState<LedgerTypeFilter>("");
  const [referenceType, setReferenceType] = useState<ReferenceFilter>("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedEntry, setSelectedEntry] = useState<MaterialLedgerEntryDto | null>(null);

  const ledger = useLedger({ plantId: plantId || undefined, materialId: materialId || undefined, ledgerType: ledgerType || undefined, page, pageSize });
  const cachedLedger = useInventoryStore((s) => s.cachedLedger);
  const plants = usePlants();
  const materials = useMaterials();
  const plantOptions = plants.data ?? [];

  const defaultPlantId = useMemo(
    () =>
      (initialPlantId && plantOptions.some((plant) => plant.id === initialPlantId) ? initialPlantId : undefined) ??
      (activePlantId && plantOptions.some((plant) => plant.id === activePlantId) ? activePlantId : undefined) ??
      plantOptions.find((plant) => plant.isDefault)?.id ??
      plantOptions[0]?.id ??
      "",
    [activePlantId, initialPlantId, plantOptions]
  );

  useEffect(() => {
    if (!plantOptions.length) {
      if (plantId) setPlantId("");
      return;
    }
    if (!plantId || !plantOptions.some((plant) => plant.id === plantId)) {
      setPlantId(defaultPlantId);
    }
  }, [defaultPlantId, plantId, plantOptions]);

  const rows = useMemo(() => ledger.data ?? (ledger.error ? cachedLedger : []), [ledger.data, ledger.error, cachedLedger]);
  const isCachedFallback = Boolean(ledger.error && cachedLedger.length);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (referenceType && row.referenceType !== referenceType) return false;
      if (dateFrom) {
        const from = new Date(`${dateFrom}T00:00:00`);
        if (new Date(row.createdAt) < from) return false;
      }
      if (dateTo) {
        const to = new Date(`${dateTo}T23:59:59`);
        if (new Date(row.createdAt) > to) return false;
      }
      if (!q) return true;
      return [
        row.material?.name ?? "",
        row.plant?.name ?? "",
        row.createdByUser?.fullName ?? "",
        row.notes ?? "",
        row.referenceId ?? "",
        row.referenceType ?? ""
      ].some((t) => t.toLowerCase().includes(q));
    });
  }, [rows, search, referenceType, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const today = new Date();
    const sameDay = (iso: string) => {
      const d = new Date(iso);
      return d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
    };
    return {
      totalEntries: filteredRows.length,
      todayMovements: filteredRows.filter((r) => sameDay(r.createdAt)).length,
      adjustments: filteredRows.filter((r) => r.ledgerType === "ADJUSTMENT").length,
      damaged: filteredRows.filter((r) => r.ledgerType === "DAMAGE").length
    };
  }, [filteredRows]);

  const canGoPrev = page > 1;
  const canGoNext = rows.length === pageSize;

  const exportRows = () => {
    const headers = ["Date Time", "Material", "Plant", "Type", "Qty Change", "Balance After", "Reference", "Performed By", "Remarks"];
    const lines = filteredRows.map((row) => [
      formatDateTime(row.createdAt),
      row.material?.name ?? "-",
      row.plant?.name ?? "-",
      row.ledgerType,
      signedQty(row),
      `${formatQuantity(row.balanceAfter)} ${row.material?.unit?.code ?? ""}`.trim(),
      row.referenceId ?? "-",
      row.createdByUser?.fullName ?? "-",
      row.notes ?? ""
    ]);
    const csv = [headers, ...lines].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `material-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch("");
    setPlantId(defaultPlantId);
    setMaterialId("");
    setLedgerType("");
    setReferenceType("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  return (
    <div className="space-y-5 pb-16 md:pb-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Material Ledger</h1>
          <p className="mt-1 text-sm text-slate-600">Track all inventory movements across plants</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <button className="onboard-btn-secondary inline-flex h-11 items-center gap-2 px-4" onClick={exportRows} type="button">
            <Download className="h-4 w-4" /> Export
          </button>
          <Link className="onboard-btn-primary inline-flex h-11 items-center gap-2 px-4" href="/dashboard/material-adjustments">
            <Plus className="h-4 w-4" /> Add Adjustment
          </Link>
        </div>
      </header>

      {isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline/API error. Showing cached ledger entries.
        </div>
      ) : null}
      {ledger.error && !isCachedFallback ? <ErrorState message={getErrorMessage(ledger.error, "Unable to load material ledger.")} /> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ledger.isLoading && !rows.length ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            <KpiCard icon={<Calendar className="h-5 w-5 text-blue-600" />} label="Total Entries" value={String(summary.totalEntries)} note="All time" />
            <KpiCard icon={<ShieldAlert className="h-5 w-5 text-emerald-600" />} label="Today's Movements" value={String(summary.todayMovements)} note={new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())} />
            <KpiCard icon={<Wrench className="h-5 w-5 text-amber-600" />} label="Adjustments" value={String(summary.adjustments)} note="All time" />
            <KpiCard icon={<Filter className="h-5 w-5 text-rose-600" />} label="Damaged Stock" value={String(summary.damaged)} note="All time" />
          </>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_180px_180px_180px_120px]">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input className="w-full pl-9" placeholder="Search material, actor, remarks..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <label className="relative block">
              <select
                className="h-12 w-full appearance-none truncate whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 pr-10 text-left text-slate-900"
                title={plantOptions.find((plant) => plant.id === plantId)?.name ?? "Select plant"}
                value={plantId}
                onChange={(e) => { setPlantId(e.target.value); setPage(1); }}
              >
                {plantOptions.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            </label>
            <select className="h-12" value={materialId} onChange={(e) => { setMaterialId(e.target.value); setPage(1); }}>
              <option value="">All Materials</option>
              {(materials.data ?? []).map((material) => <option key={material.id} value={material.id}>{material.name}</option>)}
            </select>
            <select className="h-12" value={ledgerType} onChange={(e) => { setLedgerType(e.target.value as LedgerTypeFilter); setPage(1); }}>
              <option value="">All Types</option>
              <option value="PURCHASE_IN">Purchase In</option>
              <option value="PRODUCTION_OUT">Production Out</option>
              <option value="ADJUSTMENT">Adjustment</option>
              <option value="DAMAGE">Damage</option>
            </select>
            <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 text-slate-700" onClick={() => setShowAdvanced((s) => !s)} type="button">
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </button>
          </div>

          {showAdvanced ? (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[180px_180px_200px_96px]">
              <input type="date" className="h-12" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              <input type="date" className="h-12" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              <select className="h-12" value={referenceType} onChange={(e) => setReferenceType(e.target.value as ReferenceFilter)}>
                <option value="">All References</option>
                <option value="PURCHASE">Purchase</option>
                <option value="ADJUSTMENT">Adjustment</option>
                <option value="PRODUCTION">Production</option>
                <option value="PAYMENT">Payment</option>
              </select>
              <button className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 px-3 text-slate-700" onClick={resetFilters} type="button">Reset</button>
            </div>
          ) : null}
        </div>

        {ledger.isLoading && !rows.length ? (
          <div className="p-4">
            <TableSkeleton rows={8} columns={10} />
          </div>
        ) : null}

        {!ledger.isLoading && filteredRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={search || referenceType || dateFrom || dateTo || ledgerType || materialId || plantId ? "No movements for selected filters" : "No ledger entries found"}
              description={isCachedFallback ? "Offline data unavailable for this filter set." : "Inventory movements will appear after purchases, adjustments, or production updates."}
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          </div>
        ) : null}

        {!ledger.isLoading && filteredRows.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-full table-fixed text-sm">
                <colgroup>
                  <col className="w-[9rem]" />
                  <col className="w-[11rem]" />
                  <col className="w-[12rem]" />
                  <col className="w-[8rem]" />
                  <col className="w-[8rem]" />
                  <col className="w-[11rem]" />
                  <col className="w-[22rem]" />
                  <col className="w-[7rem]" />
                </colgroup>
                <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                  <tr>
                    <th className="px-4 py-3">Date / Time</th>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Qty Change</th>
                    <th className="px-4 py-3 text-right">Qty After</th>
                    <th className="px-4 py-3">Performed By</th>
                    <th className="px-4 py-3">Remarks</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-slate-900">{formatDate(row.createdAt)}</p>
                        <p className="text-xs text-slate-500">{formatTime(row.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-slate-900">{row.material?.name ?? "-"}</p>
                        <p className="text-xs text-slate-500">{row.material?.unit?.code ?? "-"}</p>
                      </td>
                      <td className="px-4 py-3 align-top"><TypeBadge type={row.ledgerType} /></td>
                      <td className={`px-4 py-3 align-top text-right font-semibold ${quantityTone(row)}`}>{signedQty(row)}</td>
                      <td className="px-4 py-3 align-top text-right font-semibold text-slate-900">
                        {formatQuantity(row.balanceAfter)} {row.material?.unit?.code ?? ""}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                            {initials(row.createdByUser?.fullName)}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-slate-900">{row.createdByUser?.fullName ?? "-"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <RemarkPreview notes={row.notes} />
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex justify-end gap-2">
                          <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700" onClick={() => setSelectedEntry(row)} type="button">
                            <Eye className="mr-1 inline h-3.5 w-3.5" /> View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 p-3 lg:hidden">
              {filteredRows.map((row) => (
                <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-slate-900">{row.material?.name ?? "-"}</p>
                      <p className="text-xs text-slate-500">{formatDateTime(row.createdAt)} • {row.plant?.name ?? "-"}</p>
                    </div>
                    <TypeBadge type={row.ledgerType} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <MiniMetric label="Qty Change" value={signedQty(row)} tone={quantityTone(row)} />
                    <MiniMetric label="Balance" value={`${formatQuantity(row.balanceAfter)} ${row.material?.unit?.code ?? ""}`.trim()} />
                    <MiniMetric label="Performed By" value={row.createdByUser?.fullName ?? "-"} />
                  </div>
                  <RemarkPreview compact notes={row.notes} />
                  <div className="mt-3 flex gap-2">
                    <button className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={() => setSelectedEntry(row)} type="button">
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-4">
              <p className="text-sm text-slate-600">Showing page {page} with {filteredRows.length} row(s)</p>
              <div className="flex items-center gap-2">
                <select className="h-10" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
                  {[10, 20, 50].map((size) => <option key={size} value={size}>{size} / page</option>)}
                </select>
                <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} type="button">
                  Previous
                </button>
                <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoNext} onClick={() => setPage((p) => p + 1)} type="button">
                  Next
                </button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      <LedgerDetailsDrawer entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
    </div>
  );
}

function KpiCard({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note: string }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-slate-100 p-3">{icon}</div>
        <div>
          <p className="text-sm text-slate-600">{label}</p>
          <p className="text-3xl font-semibold text-slate-900">{value}</p>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">{note}</p>
    </article>
  );
}

function TypeBadge({ type }: { type: MaterialLedgerType }) {
  const styles =
    type === "PURCHASE_IN"
      ? "border-emerald-200 bg-emerald-100 text-emerald-700"
      : type === "PRODUCTION_OUT"
      ? "border-blue-200 bg-blue-100 text-blue-700"
      : type === "ADJUSTMENT"
      ? "border-amber-200 bg-amber-100 text-amber-700"
      : "border-rose-200 bg-rose-100 text-rose-700";
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${styles}`}>{type}</span>;
}

function MiniMetric({ label, value, tone = "text-slate-900" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className={`truncate text-sm font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function RemarkPreview({ notes, compact = false }: { notes?: string | null; compact?: boolean }) {
  const text = getRemarkDisplay(notes, compact ? "-" : "No remark provided");
  const [expanded, setExpanded] = useState(false);
  const canExpand = text !== "-" && text !== "No remark provided" && text.length > 100;

  return (
    <div className="max-w-full">
      <p
        className={`${compact ? "text-xs" : "text-sm"} overflow-hidden leading-5 text-slate-700`}
        title={text}
        style={expanded || !canExpand ? undefined : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}
      >
        {expanded || !canExpand ? text : `${text.slice(0, 100).trimEnd()}...`}
      </p>
      {canExpand ? (
        <button
          className="mt-1 text-xs font-semibold text-[#C2410C] hover:text-[#9A3412]"
          onClick={() => setExpanded((value) => !value)}
          type="button"
        >
          {expanded ? "View Less" : "View More"}
        </button>
      ) : null}
    </div>
  );
}

function LedgerDetailsDrawer({ entry, onClose }: { entry: MaterialLedgerEntryDto | null; onClose: () => void }) {
  if (!entry) return null;
  const qty = Number(entry.quantity ?? 0);
  const bal = Number(entry.balanceAfter ?? 0);
  const prev = bal - qty;
  return (
    <div aria-modal="true" className="fixed inset-0 z-40 flex justify-end bg-slate-950/40" role="dialog">
      <section className="h-full w-full max-w-lg overflow-y-auto bg-white p-4 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Ledger Entry Details</h3>
            <p className="text-sm text-slate-600">{entry.material?.name ?? "-"} • {entry.plant?.name ?? "-"}</p>
          </div>
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={onClose} type="button">Close</button>
        </div>
        <div className="space-y-2">
          <DrawerRow label="Date / Time" value={formatDateTime(entry.createdAt)} />
          <DrawerRow label="Movement Type" value={entry.ledgerType} />
          <DrawerRow label="Reference Type" value={entry.referenceType} />
          <DrawerRow label="Previous Balance" value={`${formatQuantity(prev)} ${entry.material?.unit?.code ?? ""}`.trim()} />
          <DrawerRow label="Movement Quantity" value={signedQty(entry)} tone={quantityTone(entry)} />
          <DrawerRow label="New Balance" value={`${formatQuantity(entry.balanceAfter)} ${entry.material?.unit?.code ?? ""}`.trim()} />
          <DrawerRow label="Performed By" value={entry.createdByUser?.fullName ?? "-"} />
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Remarks</p>
            <p className="mt-1 text-sm text-slate-700">{getRemarkDisplay(entry.notes, "No remark provided")}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function DrawerRow({ label, value, tone = "text-slate-900" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span className={`text-sm font-semibold ${tone}`}>{value}</span>
    </div>
  );
}

function signedQty(row: Pick<MaterialLedgerEntryDto, "ledgerType" | "quantity" | "material">) {
  const qty = Number(row.quantity ?? 0);
  const unit = row.material?.unit?.code ?? "";
  const inc = row.ledgerType === "PURCHASE_IN" || row.ledgerType === "ADJUSTMENT";
  return `${inc ? "+" : "-"}${formatQuantity(Math.abs(qty))}${unit ? ` ${unit}` : ""}`;
}

function quantityTone(row: Pick<MaterialLedgerEntryDto, "ledgerType">) {
  return row.ledgerType === "PURCHASE_IN" || row.ledgerType === "ADJUSTMENT" ? "text-emerald-600" : "text-rose-600";
}

function initials(name?: string) {
  if (!name) return "--";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

function formatQuantity(value: string | number) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "-";
  return new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(num);
}

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(d);
}

function formatTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }).format(d);
}

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }).format(d);
}

function getRemarkDisplay(notes?: string | null, fallback = "-") {
  const raw = notes?.trim();
  if (!raw) return fallback;
  if (isTechnicalRemark(raw)) return fallback;

  const cleaned = raw
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "")
    .replace(/\b[a-f0-9]{24,}\b/gi, "")
    .replace(/\b(?:production|purchase|adjustment|payment|transaction|reference|internal|database|db)\s+id:?\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.:;])/g, "$1")
    .trim();

  return cleaned || fallback;
}

function isTechnicalRemark(value: string) {
  return [
    /consumed for production/i,
    /production id/i,
    /purchase id/i,
    /adjustment id/i,
    /payment id/i,
    /transaction id/i,
    /reference id/i,
    /internal id/i,
    /database reference/i,
    /\buuid\b/i,
    /system generated/i,
    /auto[- ]generated/i
  ].some((pattern) => pattern.test(value));
}
