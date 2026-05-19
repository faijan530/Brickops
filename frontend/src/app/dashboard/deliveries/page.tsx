"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, RetryState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { useDeliveryList, useSalesReplayWorker } from "@/modules/sales/hooks";
import { useAuthStore } from "@/store/auth.store";

export default function DeliveriesPage() {
  useSalesReplayWorker();
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const deliveries = useDeliveryList({
    plantId: activePlantId || undefined,
    search: search || undefined,
    page,
    pageSize
  });

  if (deliveries.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
        <TableSkeleton rows={8} columns={6} />
      </div>
    );
  }
  if (deliveries.error) return <RetryState message="Unable to load deliveries." onRetry={() => void deliveries.refetch()} />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Deliveries</h2>
        <p className="text-sm text-slate-600">OTP/photo-backed delivery confirmations and proof tracking.</p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-2 md:grid-cols-2">
          <input placeholder="Search vehicle/driver/invoice" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { setSearch(""); setPage(1); }} type="button">Reset</button>
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          <span>Dispatch</span><span>Sale</span><span>Delivered By</span><span>Delivered At</span><span>Action</span>
        </div>
        {deliveries.data?.rows?.length ? (
          deliveries.data.rows.map((row: any) => (
            <div key={row.id} className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
              <span>{row.dispatch?.vehicleNumber || row.dispatchId}</span>
              <span>{row.dispatch?.sale?.invoiceNumber || row.dispatch?.saleId || "-"}</span>
              <span>{row.deliveredByUser?.name || "-"}</span>
              <span>{new Date(row.deliveredAt).toLocaleString()}</span>
              <Link className="rounded-lg border border-slate-300 px-2 py-1 text-xs" href={`/dashboard/deliveries/${row.id}`}>View</Link>
            </div>
          ))
        ) : (
          <div className="p-4"><EmptyState title="No deliveries found" description="Confirm deliveries from dispatch details." /></div>
        )}
      </section>
      <div className="flex items-center justify-end gap-2">
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <span className="text-sm text-slate-600">Page {deliveries.data?.page ?? page}</span>
        <button
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
          disabled={!deliveries.data || deliveries.data.page * deliveries.data.pageSize >= deliveries.data.total}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
