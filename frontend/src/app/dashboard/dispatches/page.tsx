"use client";

import Link from "next/link";
import { useState } from "react";
import { useDispatchList, useSalesReplayWorker } from "@/modules/sales/hooks";
import { useAuthStore } from "@/store/auth.store";
import { EmptyState, RetryState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";

export default function DispatchesPage() {
  useSalesReplayWorker();
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [driverSearch, setDriverSearch] = useState("");
  const [dispatchStatus, setDispatchStatus] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const dispatches = useDispatchList({
    plantId: activePlantId || undefined,
    vehicleSearch: vehicleSearch || undefined,
    driverSearch: driverSearch || undefined,
    dispatchStatus: (dispatchStatus || undefined) as any,
    page,
    pageSize
  });

  if (dispatches.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-3">
          <CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
        <TableSkeleton rows={8} columns={6} />
      </div>
    );
  }
  if (dispatches.error) return <RetryState message="Unable to load dispatches." onRetry={() => void dispatches.refetch()} />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Dispatches</h2>
        <p className="text-sm text-slate-600">Vehicle assignment, scheduling, and live dispatch workflow tracking.</p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-2 md:grid-cols-4">
          <input placeholder="Search vehicle" value={vehicleSearch} onChange={(e) => { setVehicleSearch(e.target.value); setPage(1); }} />
          <input placeholder="Search driver" value={driverSearch} onChange={(e) => { setDriverSearch(e.target.value); setPage(1); }} />
          <select value={dispatchStatus} onChange={(e) => { setDispatchStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="LOADING">Loading</option>
            <option value="IN_TRANSIT">In Transit</option>
            <option value="DELIVERED">Delivered</option>
          </select>
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { setVehicleSearch(""); setDriverSearch(""); setDispatchStatus(""); setPage(1); }} type="button">
            Reset
          </button>
        </div>
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          <span>Vehicle</span><span>Driver</span><span>Date</span><span>Status</span><span>Action</span>
        </div>
        {dispatches.data?.rows?.length ? (
          dispatches.data.rows.map((row: any) => (
            <div key={row.id} className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
              <span>{row.vehicleNumber}</span>
              <span>{row.driverName}</span>
              <span>{new Date(row.dispatchDate).toLocaleString()}</span>
              <span className="inline-flex h-7 items-center rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-700 w-fit">{row.dispatchStatus}</span>
              <Link className="rounded-lg border border-slate-300 px-2 py-1 text-xs" href={`/dashboard/dispatches/${row.id}`}>View</Link>
            </div>
          ))
        ) : (
          <div className="p-4"><EmptyState title="No dispatches found" description="Create dispatches from sale details or update filters." /></div>
        )}
      </section>
      <div className="flex items-center justify-end gap-2">
        <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <span className="text-sm text-slate-600">Page {dispatches.data?.page ?? page}</span>
        <button
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
          disabled={!dispatches.data || dispatches.data.page * dispatches.data.pageSize >= dispatches.data.total}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
