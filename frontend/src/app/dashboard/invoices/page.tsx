"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { EmptyState, RetryState } from "@/components/feedback";
import { useInvoiceList } from "@/modules/sales/hooks";
import { useAuthStore } from "@/store/auth.store";

export default function InvoicesPage() {
  const [search, setSearch] = useState("");
  const [invoiceType, setInvoiceType] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const activePlantId = useAuthStore((s) => s.activePlantId);

  const invoices = useInvoiceList({
    plantId: activePlantId || undefined,
    search: search || undefined,
    invoiceType: (invoiceType || undefined) as any,
    dateFrom: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
    dateTo: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
    page,
    pageSize: 20
  });

  const totals = useMemo(() => {
    const rows = invoices.data?.rows ?? [];
    return rows.reduce((sum: number, row: any) => sum + Number(row.totalAmount ?? 0), 0);
  }, [invoices.data]);

  if (invoices.isLoading) return <div className="space-y-4"><CardSkeleton /><TableSkeleton rows={8} columns={6} /></div>;
  if (invoices.error) return <RetryState message="Unable to load invoices." onRetry={() => void invoices.refetch()} />;

  return (
    <div className="space-y-4 pb-24 md:pb-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-2xl font-semibold text-slate-900">Invoices</h2>
        <p className="text-sm text-slate-600">Immutable billing snapshots with GST/non-GST totals.</p>
        <p className="mt-2 text-xs text-slate-500">Visible page total: {totals.toFixed(2)}</p>
        <div className="mt-3 grid gap-2 md:grid-cols-5">
          <input placeholder="Search invoice/customer/mobile/GSTIN" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select value={invoiceType} onChange={(e) => { setInvoiceType(e.target.value); setPage(1); }}>
            <option value="">All Types</option>
            <option value="GST">GST</option>
            <option value="NON_GST">NON_GST</option>
          </select>
          <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} />
          <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} />
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => { setSearch(""); setInvoiceType(""); setFromDate(""); setToDate(""); setPage(1); }} type="button">Reset</button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700">
          <span>Invoice / Customer</span><span>Date</span><span>Type</span><span>Total</span><span>Action</span>
        </div>
        {invoices.data?.rows?.length ? invoices.data.rows.map((row: any) => (
          <div key={row.id} className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
            <div><p className="font-semibold">{row.invoiceNumber}</p><p className="text-xs text-slate-500">{row.customerName}</p></div>
            <span>{new Date(row.salesDate).toLocaleDateString()}</span>
            <span>{row.invoiceType}</span>
            <span>{row.totalAmount}</span>
            <Link className="rounded border border-slate-300 px-2 py-1 text-xs" href={`/dashboard/invoices/${row.saleId}`}>Open</Link>
          </div>
        )) : <div className="p-4"><EmptyState title="No invoices found" description="Try changing filters or create a new sale." /></div>}
      </section>

      <div className="flex items-center justify-end gap-2">
        <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <span className="text-sm text-slate-600">Page {invoices.data?.page ?? page}</span>
        <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" disabled={!invoices.data || invoices.data.page * invoices.data.pageSize >= invoices.data.total} onClick={() => setPage((p) => p + 1)}>Next</button>
      </div>
    </div>
  );
}
