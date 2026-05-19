"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
  const [salesStatus, setSalesStatus] = useState<string>("");
  const [salesDateFrom, setSalesDateFrom] = useState("");
  const [salesDateTo, setSalesDateTo] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const user = useAuthStore((s) => s.user);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const queue = useSalesStore((s) => s.queue);
  const scopedQueue = useMemo(() => queue.filter((entry) => entry.scopeKey === scopeKey), [queue, scopeKey]);

  const sales = useSalesList({
    search: search || undefined,
    invoiceNumber: invoiceNumber || undefined,
    salesStatus: (salesStatus || undefined) as any,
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

  if (sales.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
        <TableSkeleton rows={8} columns={8} />
      </div>
    );
  }

  if (sales.error) return <RetryState message="Unable to load sales right now." onRetry={() => void sales.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Sales</h2>
          <p className="text-sm text-slate-600">Create and track sales, dispatch lifecycle, and billing status.</p>
        </div>
        <Link className="onboard-btn-primary px-5" href="/dashboard/sales/new">+ New Sale</Link>
      </div>

      {!!scopedQueue.length && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800">
          Offline queue: pending {scopedQueue.filter((q) => q.state === "pending").length}, syncing {scopedQueue.filter((q) => q.state === "syncing").length}, failed {scopedQueue.filter((q) => q.state === "failed").length}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <StatCard label="Visible Sales" value={String(stats.count)} note="Current page" />
        <StatCard label="Page Total" value={stats.total.toFixed(2)} note="Sum of total amount" />
        <StatCard label="Page Due" value={stats.due.toFixed(2)} note="Outstanding in visible rows" />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-2 md:grid-cols-6">
          <input placeholder="Search customer/mobile/GSTIN/invoice" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <input placeholder="Invoice # search" value={invoiceNumber} onChange={(e) => { setInvoiceNumber(e.target.value); setPage(1); }} />
          <select value={salesStatus} onChange={(e) => { setSalesStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="DELIVERED">Delivered</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <input type="date" value={salesDateFrom} onChange={(e) => { setSalesDateFrom(e.target.value); setPage(1); }} />
          <input type="date" value={salesDateTo} onChange={(e) => { setSalesDateTo(e.target.value); setPage(1); }} />
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { setSearch(""); setInvoiceNumber(""); setSalesStatus(""); setSalesDateFrom(""); setSalesDateTo(""); setPage(1); }} type="button">
            Reset
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[1.1fr_1fr_0.9fr_0.9fr_0.8fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          <span>Invoice / Customer</span><span>Date</span><span>Total</span><span>Due</span><span>Status</span><span>Actions</span>
        </div>
        {sales.data?.rows?.length ? (
          sales.data.rows.map((row: any) => (
            <div key={row.id} className="grid grid-cols-[1.1fr_1fr_0.9fr_0.9fr_0.8fr_auto] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-800">{row.invoiceNumber || "-"}</p>
                <p className="text-xs text-slate-500">{row.customer?.name ?? "-"}</p>
              </div>
              <span>{new Date(row.salesDate).toLocaleDateString()}</span>
              <span>{row.totalAmount}</span>
              <span>{row.dueAmount}</span>
              <span className="inline-flex h-7 items-center rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-700">{row.salesStatus}</span>
              <Link className="rounded-lg border border-slate-300 px-2 py-1 text-xs" href={`/dashboard/sales/${row.id}`}>View</Link>
            </div>
          ))
        ) : (
          <div className="p-4"><EmptyState title="No sales found" description="Create your first sale or adjust filters." /></div>
        )}
      </section>

      <div className="flex items-center justify-end gap-2">
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <span className="text-sm text-slate-600">Page {sales.data?.page ?? page}</span>
        <button
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
          disabled={!sales.data || sales.data.page * sales.data.pageSize >= sales.data.total}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
      {scopedQueue.some((q) => q.state === "failed") ? (
        <ErrorState message="Some offline operations failed. Open sale details and retry failed queue items." />
      ) : null}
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
