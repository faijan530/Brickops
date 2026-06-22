"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FileText, MoreVertical, Trash2, User } from "lucide-react";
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
  const pageSize = 20;

  const activePlantId = useAuthStore((s) => s.activePlantId);
  const user = useAuthStore((s) => s.user);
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
    <div className="space-y-4">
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
          <Link className="onboard-btn-primary px-5" href="/dashboard/sales/new">
            + New Sale
          </Link>
        </div>
      </div>

      {!!scopedQueue.length && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800">
          Offline queue: pending {scopedQueue.filter((q) => q.state === "pending").length}, syncing {scopedQueue.filter((q) => q.state === "syncing").length}, failed{" "}
          {scopedQueue.filter((q) => q.state === "failed").length}
        </div>
      )}

      {exportError ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{exportError}</div> : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Sales Records" value={String(stats.salesRecords)} note="Filtered sales entries" />
        <StatCard label="Total Billing" value={formatMoney(stats.totalBilling)} note="Filtered billed amount" />
        <StatCard label="Total Received" value={formatMoney(stats.totalReceived)} note="Filtered collected amount" />
        <StatCard label="Total Due" value={formatMoney(stats.totalDue)} note="Filtered outstanding amount" />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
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
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            {sales.data?.rows?.length ? (
              sales.data.rows.map((row: any) => {
                const items = Array.isArray(row.items) ? row.items : [];
                const totalQty = items.reduce((sum: number, item: any) => sum + Number(item.quantity ?? 0), 0);
                const brickSize = items.map((item: any) => item?.brickSize?.name).filter(Boolean).join(", ") || "-";
                return (
                  <div key={row.id} className="grid grid-cols-10 gap-2 border-b border-slate-100 px-4 py-3 text-sm">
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
                      <p className="font-semibold text-emerald-700">{formatMoney(row.paidAmount)}</p>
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
                          <Link className="flex min-h-11 items-center gap-2 border-t border-slate-100 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50" href={`/dashboard/sales/${row.id}`} onClick={() => setOpenActionId(null)}>
                            <Trash2 className="h-4 w-4" />
                            <span>Delete Sale</span>
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-4">
                <EmptyState title="No sales found for the selected filters." description="Try changing the filters to see sales records." />
                <div className="mt-3">
                  <button
                    className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            )}
          </div>
        </div>
      </section>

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

function StatCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="mt-1 text-4xl font-semibold tracking-tight text-[#0F172A]">{value}</p>
      <p className="text-sm text-slate-500">{note}</p>
    </div>
  );
}

function formatMoney(value: unknown) {
  const amount = Number(value ?? 0);
  if (Number.isNaN(amount)) return "₹0";
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(amount)}`;
}
