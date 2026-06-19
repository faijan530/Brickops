"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FileText, MoreVertical, Trash2, User } from "lucide-react";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { useSalesList, useSalesReplayWorker } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";

export default function SalesPage() {
  useSalesReplayWorker();
  const [search, setSearch] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [salesDateFrom, setSalesDateFrom] = useState("");
  const [salesDateTo, setSalesDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const pageSize = 20;

  const activePlantId = useAuthStore((s) => s.activePlantId);
  const user = useAuthStore((s) => s.user);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const queue = useSalesStore((s) => s.queue);
  const scopedQueue = useMemo(() => queue.filter((entry) => entry.scopeKey === scopeKey), [queue, scopeKey]);

  const sales = useSalesList({
    search: search || undefined,
    invoiceNumber: invoiceNumber || undefined,
    salesDateFrom: salesDateFrom ? new Date(`${salesDateFrom}T00:00:00.000Z`).toISOString() : undefined,
    salesDateTo: salesDateTo ? new Date(`${salesDateTo}T23:59:59.999Z`).toISOString() : undefined,
    plantId: activePlantId || undefined,
    page,
    pageSize
  });

  const stats = useMemo(() => {
    const rows = sales.data?.rows ?? [];
    const total = rows.reduce((sum, row: any) => sum + Number(row.totalAmount ?? 0), 0);
    const due = rows.reduce((sum, row: any) => sum + Number(row.dueAmount ?? 0), 0);
    return { count: rows.length, total, due };
  }, [sales.data]);

  const totalPages = Math.max(1, Math.ceil((sales.data?.total ?? 0) / (sales.data?.pageSize ?? pageSize)));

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
        <Link className="onboard-btn-primary px-5" href="/dashboard/sales/new">
          + New Sale
        </Link>
      </div>

      {!!scopedQueue.length && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800">
          Offline queue: pending {scopedQueue.filter((q) => q.state === "pending").length}, syncing {scopedQueue.filter((q) => q.state === "syncing").length}, failed{" "}
          {scopedQueue.filter((q) => q.state === "failed").length}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <StatCard label="Sales Records" value={String(stats.count)} note="Total sales entries" />
        <StatCard label="Total Billing" value={formatMoney(stats.total)} note="Total amount billed" />
        <StatCard label="Outstanding" value={formatMoney(stats.due)} note="Pending customer payments" />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <input placeholder="Search customer/mobile/GSTIN/invoice" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <input placeholder="Invoice # search" value={invoiceNumber} onChange={(e) => { setInvoiceNumber(e.target.value); setPage(1); }} />
          <input type="date" value={salesDateFrom} onChange={(e) => { setSalesDateFrom(e.target.value); setPage(1); }} />
          <input type="date" value={salesDateTo} onChange={(e) => { setSalesDateTo(e.target.value); setPage(1); }} />
          <button className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { setSearch(""); setInvoiceNumber(""); setSalesDateFrom(""); setSalesDateTo(""); setPage(1); }} type="button">
            Reset
          </button>
        </div>
      </section>

      <section className="overflow-visible rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto overflow-y-visible">
          <div className={`min-w-[1160px] ${openActionId ? "pb-28" : ""}`}>
            <div className="sticky top-0 z-10 grid grid-cols-9 gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-[15px] font-semibold text-slate-700">
              <span>Invoice</span>
              <span>Customer</span>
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
                  <div key={row.id} className="grid grid-cols-9 gap-2 border-b border-slate-100 px-4 py-3 text-sm">
                    <div>
                      <p className="whitespace-nowrap font-semibold text-slate-800">{row.invoiceNumber || "-"}</p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-700">{row.customer?.name ?? "-"}</p>
                    </div>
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
                  <button className="min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { setSearch(""); setInvoiceNumber(""); setSalesDateFrom(""); setSalesDateTo(""); setPage(1); }} type="button">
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
