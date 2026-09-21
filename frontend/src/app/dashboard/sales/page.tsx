"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FileText, LayoutGrid, MoreVertical, Table as TableIcon, Trash2, User } from "lucide-react";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { useDownloadSalesReportPdf, useSalesList, useSalesReplayWorker } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";
import type { SalesFilterPaymentStatus, SalesListParams } from "@/modules/sales/api";
import { errorMapper } from "@/utils/error/errorMapper";

type SalesFilters = {
  search: string;
  invoiceNumber: string;
  salesDateFrom: string;
  salesDateTo: string;
  paymentStatus: "" | SalesFilterPaymentStatus;
};

const EMPTY_FILTERS: SalesFilters = {
  search: "",
  invoiceNumber: "",
  salesDateFrom: "",
  salesDateTo: "",
  paymentStatus: ""
};

export default function SalesPage() {
  useSalesReplayWorker();
  const [filters, setFilters] = useState<SalesFilters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<SalesFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");
  const pageSize = 20;

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  const activePlantId = useAuthStore((s) => s.activePlantId);
  const user = useAuthStore((s) => s.user);
  const canManageSales = user?.role?.name === "Owner" || user?.role?.name === "Manager";
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const queue = useSalesStore((s) => s.queue);
  const scopedQueue = useMemo(() => queue.filter((entry) => entry.scopeKey === scopeKey), [queue, scopeKey]);
  const dateRangeError =
    filters.salesDateFrom && filters.salesDateTo && filters.salesDateFrom > filters.salesDateTo ? "From Date must be on or before To Date." : "";
  const queryParams = useMemo<SalesListParams>(
    () => ({
      search: appliedFilters.search || undefined,
      invoiceNumber: appliedFilters.invoiceNumber || undefined,
      salesDateFrom: appliedFilters.salesDateFrom ? new Date(`${appliedFilters.salesDateFrom}T00:00:00.000Z`).toISOString() : undefined,
      salesDateTo: appliedFilters.salesDateTo ? new Date(`${appliedFilters.salesDateTo}T23:59:59.999Z`).toISOString() : undefined,
      paymentStatus: appliedFilters.paymentStatus || undefined,
      plantId: activePlantId || undefined,
      page,
      pageSize
    }),
    [activePlantId, appliedFilters, page]
  );

  useEffect(() => {
    if (!dateRangeError) setAppliedFilters(filters);
  }, [dateRangeError, filters]);

  const sales = useSalesList(queryParams);
  const downloadPdf = useDownloadSalesReportPdf();
  const stats = sales.data?.summary ?? { salesRecords: 0, totalBilling: 0, totalReceived: 0, totalDue: 0 };
  const exportParams = useMemo<Omit<SalesListParams, "page" | "pageSize">>(
    () => ({
      search: appliedFilters.search || undefined,
      invoiceNumber: appliedFilters.invoiceNumber || undefined,
      salesDateFrom: appliedFilters.salesDateFrom ? new Date(`${appliedFilters.salesDateFrom}T00:00:00.000Z`).toISOString() : undefined,
      salesDateTo: appliedFilters.salesDateTo ? new Date(`${appliedFilters.salesDateTo}T23:59:59.999Z`).toISOString() : undefined,
      paymentStatus: appliedFilters.paymentStatus || undefined,
      plantId: activePlantId || undefined
    }),
    [activePlantId, appliedFilters]
  );

  const totalPages = Math.max(1, Math.ceil((sales.data?.total ?? 0) / (sales.data?.pageSize ?? pageSize)));

  const handleDownloadPdf = async () => {
    setExportError(null);
    try {
      const result = await downloadPdf.mutateAsync(exportParams);
      const url = URL.createObjectURL(result.blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(errorMapper(error).userMessage || "Unable to export sales report.");
    }
  };

  if (sales.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
        <TableSkeleton rows={8} columns={8} />
      </div>
    );
  }

  if (sales.error) return <RetryState message="Unable to load sales records. Please try again." onRetry={() => void sales.refetch()} />;

  return (
    <div className="space-y-4 pb-24 md:pb-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Sales</h2>
          <p className="text-sm text-slate-600">Create completed sales, billing, and outstanding tracking.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLoader
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            isLoading={downloadPdf.isPending}
            loadingText="Preparing PDF..."
            disabled={stats.salesRecords === 0}
            onClick={handleDownloadPdf}
            tone="neutral"
          >
            Download PDF
          </ButtonLoader>
          {canManageSales ? (
            <Link className="onboard-btn-primary px-5" href="/dashboard/sales/new">
              + New Sale
            </Link>
          ) : null}
        </div>
      </div>

      {!!scopedQueue.length && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800">
          Offline queue: pending {scopedQueue.filter((q) => q.state === "pending").length}, syncing {scopedQueue.filter((q) => q.state === "syncing").length}, failed{" "}
          {scopedQueue.filter((q) => q.state === "failed").length}
        </div>
      )}

      {exportError ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{exportError}</div> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Sales Records"
          value={String(stats.salesRecords)}
          note="Filtered sales entries"
          accentColor="bg-purple-600"
          valueClassName="text-purple-950 font-bold"
          bgClass="bg-purple-50/25"
        />
        <StatCard
          label="Total Billing"
          value={formatMoney(stats.totalBilling)}
          note="Filtered billed amount"
          accentColor="bg-blue-600"
          valueClassName="text-slate-900 font-mono"
          bgClass="bg-blue-50/20"
        />
        <StatCard
          label="Total Received"
          value={formatMoney(stats.totalReceived)}
          note="Filtered collected amount"
          accentColor="bg-emerald-600"
          valueClassName="text-emerald-700 font-mono"
          bgClass="bg-emerald-50/30"
        />
        <StatCard
          label="Total Due"
          value={formatMoney(stats.totalDue)}
          note="Filtered due amount"
          accentColor="bg-rose-600"
          valueClassName="text-rose-600 font-mono"
          bgClass="bg-rose-50/30"
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Filter Sales Records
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

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">Customer Search</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Search customer/mobile/GSTIN"
              value={filters.search}
              onChange={(e) => {
                setFilters((current) => ({ ...current, search: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">Invoice Search</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Search invoice number"
              value={filters.invoiceNumber}
              onChange={(e) => {
                setFilters((current) => ({ ...current, invoiceNumber: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">From Date</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="date"
              value={filters.salesDateFrom}
              onChange={(e) => {
                setFilters((current) => ({ ...current, salesDateFrom: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">To Date</span>
            <input
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              type="date"
              value={filters.salesDateTo}
              onChange={(e) => {
                setFilters((current) => ({ ...current, salesDateTo: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-sm text-slate-600">
            <span className="mb-1 block font-medium">Payment Status</span>
            <select
              className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              value={filters.paymentStatus}
              onChange={(e) => {
                setFilters((current) => ({ ...current, paymentStatus: e.target.value as SalesFilters["paymentStatus"] }));
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="DUE">Due</option>
              <option value="PAID">Paid</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 transition"
              onClick={() => {
                setFilters(EMPTY_FILTERS);
                setAppliedFilters(EMPTY_FILTERS);
                setPage(1);
              }}
              type="button"
            >
              Reset
            </button>
          </div>
        </div>
        {dateRangeError ? <p className="mt-3 text-sm text-rose-600">{dateRangeError}</p> : null}
      </section>

      {!sales.data?.rows?.length ? (
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <EmptyState title="No sales found for the selected filters." description="Try changing the filters to see sales records." />
          <div className="mt-3">
            <button
              className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 transition"
              onClick={() => {
                setFilters(EMPTY_FILTERS);
                setAppliedFilters(EMPTY_FILTERS);
                setPage(1);
              }}
              type="button"
            >
              Reset filters
            </button>
          </div>
        </div>
      ) : viewMode === "CARD" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sales.data.rows.map((row: any) => {
            const items = Array.isArray(row.items) ? row.items : [];
            const totalQty = items.reduce((sum: number, item: any) => sum + Number(item.quantity ?? 0), 0);
            const brickSize = items.map((item: any) => item?.brickSize?.name).filter(Boolean).join(", ") || "-";
            const isDue = Number(row.dueAmount ?? 0) > 0;
            const receivedAmount = Math.max(0, Number(row.totalAmount ?? 0) - Number(row.dueAmount ?? 0));

            return (
              <div
                key={row.id}
                className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 pl-6 pb-5 shadow-sm hover:shadow-md transition space-y-4"
              >
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${isDue ? "bg-rose-600" : "bg-emerald-600"}`} />

                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">{row.invoiceNumber || "-"}</span>
                      <span className="text-xs text-slate-400 font-medium">• {new Date(row.salesDate).toLocaleDateString("en-IN")}</span>
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm mt-0.5 truncate">{row.customer?.name ?? "-"}</h3>
                    {row.customer?.mobile ? (
                      <p className="text-xs font-mono text-slate-500 mt-0.5">{row.customer.mobile}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${isDue ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"}`}>
                      {isDue ? "Due" : "Paid"}
                    </span>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-extrabold text-blue-700 border border-blue-200 font-mono">
                      Qty: {new Intl.NumberFormat("en-IN").format(totalQty)}
                    </span>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">Brick Size</span>
                    <span className="font-bold text-slate-900 mt-0.5 block truncate text-xs">{brickSize}</span>
                  </div>
                  <div className="bg-blue-50/70 p-2.5 rounded-xl border border-blue-200/80">
                    <span className="text-blue-700 text-[11px] block font-bold uppercase tracking-wider">Total Quantity</span>
                    <span className="font-extrabold text-blue-900 mt-0.5 block font-mono text-sm">
                      {new Intl.NumberFormat("en-IN").format(totalQty)} Pcs
                    </span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">Total Billing</span>
                    <span className="font-bold text-slate-900 mt-0.5 block font-mono text-xs">{formatMoney(row.totalAmount)}</span>
                  </div>
                  <div className="bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200/80">
                    <span className="text-emerald-700 text-[11px] block font-bold uppercase tracking-wider">Received</span>
                    <span className="font-bold text-emerald-800 mt-0.5 block font-mono text-xs">{formatMoney(receivedAmount)}</span>
                  </div>
                  {isDue ? (
                    <div className="col-span-2 bg-rose-50/80 p-2.5 rounded-xl border border-rose-200/80 flex items-center justify-between">
                      <span className="text-rose-700 text-[11px] font-bold uppercase tracking-wider">Total Due Amount</span>
                      <span className="font-extrabold text-rose-700 font-mono text-sm">{formatMoney(row.dueAmount)}</span>
                    </div>
                  ) : null}
                </div>

                {/* Actions Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs font-semibold">
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/dashboard/invoices/${row.id}`}
                      className="inline-flex items-center gap-1.5 text-[#7A1F2B] hover:text-[#5F1620] hover:underline"
                    >
                      <FileText className="h-4 w-4" />
                      <span>Receipt</span>
                    </Link>
                    {row.customer?.id ? (
                      <Link
                        href={`/dashboard/customers/${row.customer.id}/statement`}
                        className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 hover:underline"
                      >
                        <User className="h-4 w-4" />
                        <span>Statement</span>
                      </Link>
                    ) : null}
                  </div>
                  {canManageSales ? (
                    <Link
                      href={`/dashboard/sales/${row.id}`}
                      className="inline-flex items-center gap-1.5 text-rose-600 hover:text-rose-800 hover:underline"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Cancel</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <section className="overflow-visible rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto overflow-y-visible">
            <div className={`min-w-[1280px] ${openActionId ? "pb-28" : ""}`}>
              <div className="sticky top-0 z-10 grid grid-cols-10 gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-[15px] font-semibold text-slate-700">
                <span>Invoice</span>
                <span>Customer</span>
                <span>Mobile</span>
                <span>Date</span>
                <span>Brick Size</span>
                <span>Qty</span>
                <span>Bill Amount</span>
                <span>Received</span>
                <span>Outstanding</span>
                <span>Actions</span>
              </div>
              {sales.data.rows.map((row: any) => {
                const items = Array.isArray(row.items) ? row.items : [];
                const totalQty = items.reduce((sum: number, item: any) => sum + Number(item.quantity ?? 0), 0);
                const brickSize = items.map((item: any) => item?.brickSize?.name).filter(Boolean).join(", ") || "-";
                return (
                  <div key={row.id} className="grid grid-cols-10 gap-2 border-b border-slate-100 px-4 py-3 text-sm hover:bg-slate-50/70 transition">
                    <div>
                      <p className="whitespace-nowrap font-semibold text-slate-800">{row.invoiceNumber || "-"}</p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-700">{row.customer?.name ?? "-"}</p>
                    </div>
                    <span>{row.customer?.mobile ?? "-"}</span>
                    <span>{new Date(row.salesDate).toLocaleDateString()}</span>
                    <span>{brickSize}</span>
                    <span>{totalQty}</span>
                    <div className="flex h-full items-center text-left">
                  <p className="font-semibold text-slate-900">{formatMoney(row.totalAmount)}</p>
                </div>
                <div className="flex h-full items-center text-left">
                  <p className="font-semibold text-emerald-700">{formatMoney(Math.max(0, Number(row.totalAmount ?? 0) - Number(row.dueAmount ?? 0)))}</p>
                </div>
                <div className="flex h-full items-center text-left">
                  <p className="font-semibold text-amber-700">{formatMoney(row.dueAmount)}</p>
                </div>
                    <div className="relative">
                      <button
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
                        type="button"
                        aria-label="Open actions menu"
                        onClick={() => setOpenActionId((id) => (id === row.id ? null : row.id))}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {openActionId === row.id ? (
                        <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                          <Link className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" href={`/dashboard/invoices/${row.id}`} onClick={() => setOpenActionId(null)}>
                            <FileText className="h-4 w-4 text-slate-500" />
                            <span>View Receipt</span>
                          </Link>
                          {row.customer?.id ? (
                            <Link className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" href={`/dashboard/customers/${row.customer.id}/statement`} onClick={() => setOpenActionId(null)}>
                              <User className="h-4 w-4 text-slate-500" />
                              <span>Customer Statement</span>
                            </Link>
                          ) : (
                            <span className="flex min-h-11 cursor-not-allowed items-center gap-2 px-3 py-2 text-sm text-slate-400">
                              <User className="h-4 w-4" />
                              <span>Customer Statement</span>
                            </span>
                          )}
                          {canManageSales ? (
                            <Link className="flex min-h-11 items-center gap-2 border-t border-slate-100 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50" href={`/dashboard/sales/${row.id}`} onClick={() => setOpenActionId(null)}>
                              <Trash2 className="h-4 w-4" />
                              <span>Cancel Sale</span>
                            </Link>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <div className="flex items-center justify-end gap-2">
        <button className="min-h-11 rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
          Previous
        </button>
        <span className="text-sm text-slate-600">
          Page {sales.data?.page ?? page} of {totalPages}
        </span>
        <button className="min-h-11 rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={!sales.data || sales.data.page * sales.data.pageSize >= sales.data.total} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>

      {scopedQueue.some((q) => q.state === "failed") ? <ErrorState message="Some offline operations failed. Retry when online." /> : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  note,
  accentColor = "",
  valueClassName = "text-[#0F172A]",
  bgClass = "bg-white"
}: {
  label: string;
  value: string;
  note: string;
  accentColor?: string;
  valueClassName?: string;
  bgClass?: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-slate-200 ${bgClass} p-6 pl-7 min-h-[124px] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-2.5`}>
      {accentColor ? <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} /> : null}
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">{label}</p>
        <p className={`text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 ${valueClassName}`}>{value}</p>
      </div>
      <p className="text-xs text-slate-500 font-medium pt-1 border-t border-slate-100/60">{note}</p>
    </div>
  );
}

function formatMoney(value: unknown) {
  const amount = Number(value ?? 0);
  if (Number.isNaN(amount)) return "₹0";
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount)}`;
}
