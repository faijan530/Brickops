"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CardSkeleton } from "@/components/ui/loading";
import { EmptyState, RetryState } from "@/components/feedback";
import { useSalesLedgerBySaleId } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";

const EMPTY_LEDGER_ROWS: any[] = [];

export default function SaleLedgerPage() {
  const params = useParams<{ id: string }>();
  const saleId = params.id;
  const user = useAuthStore((s) => s.user);
  const scopeSaleKey = user ? `${user.tenantId}:${user.id}:${saleId}` : "anonymous";
  const cachedRows = useSalesStore((s) => (s.ledgerCacheByScopeSale[scopeSaleKey] as any[] | undefined) ?? EMPTY_LEDGER_ROWS);
  const cacheUpdatedAt = useSalesStore((s) => s.cacheUpdatedAtByScopeSale[scopeSaleKey]);

  const [page, setPage] = useState(1);
  const [ledgerType, setLedgerType] = useState("");
  const [search, setSearch] = useState("");

  const ledger = useSalesLedgerBySaleId(saleId, {
    page,
    pageSize: 20,
    ledgerType: (ledgerType || undefined) as any,
    search: search || undefined
  });

  const rows = useMemo(() => {
    const serverRows = ((ledger.data as { rows?: any[] } | undefined)?.rows) ?? [];
    return serverRows.length ? serverRows : cachedRows;
  }, [ledger.data, cachedRows]);

  const isOfflineFallback = Boolean(ledger.error && cachedRows.length > 0);

  if (ledger.isLoading && !rows.length) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><CardSkeleton /></div>;
  if (ledger.error && !rows.length) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><RetryState message="Unable to load sales ledger." onRetry={() => void ledger.refetch()} /></div>;

  return (
    <div className="space-y-4 pb-24 md:pb-4">
      <PageBackLink href="/dashboard/sales" label="Back to Sales" />
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900">Sales Ledger</h2>
            <p className="text-sm text-slate-600">Immutable, chronological ledger for sale {saleId}</p>
            {isOfflineFallback ? <p className="text-xs text-amber-700">Offline snapshot mode. Cached {cacheUpdatedAt ? new Date(cacheUpdatedAt).toLocaleString() : "recently"}.</p> : null}
          </div>
          <Link className="rounded-lg border border-slate-300 px-3 py-2 text-sm" href={`/dashboard/invoices/${saleId}`}>Open Invoice</Link>
        </div>

        <div className="mt-3 grid gap-2 md:grid-cols-4">
          <select value={ledgerType} onChange={(e) => { setLedgerType(e.target.value); setPage(1); }}>
            <option value="">All Types</option>
            <option value="SALE_CREATED">SALE_CREATED</option>
            <option value="STOCK_DEDUCTED">STOCK_DEDUCTED</option>
            <option value="INVOICE_GENERATED">INVOICE_GENERATED</option>
            <option value="SALE_CANCELLED">SALE_CANCELLED</option>
          </select>
          <input placeholder="Search notes/reference" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[0.9fr_1fr_1fr_1fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700">
          <span>Timestamp</span><span>Ledger Type</span><span>Actor</span><span>Reference</span><span>Notes</span>
        </div>
        {rows.length ? rows.map((row: any) => (
          <div key={row.id} className="grid grid-cols-[0.9fr_1fr_1fr_1fr_1fr] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
            <span>{new Date(row.createdAt).toLocaleString()}</span>
            <span className="font-semibold">{row.ledgerType}</span>
            <span>{row.createdByUser?.fullName || row.createdBy || "-"}</span>
            <span>{row.referenceType}{row.referenceId ? `:${row.referenceId}` : ""}</span>
            <span>{row.notes || "-"}</span>
          </div>
        )) : <EmptyState title="No ledger entries" description="No entries found for this sale." />}
      </section>

      <div className="flex items-center justify-end gap-2">
        <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
        <span className="text-sm text-slate-600">Page {((ledger.data as { page?: number } | undefined)?.page) ?? page}</span>
        <button
          className="rounded border border-slate-300 px-3 py-1.5 text-sm"
          disabled={!ledger.data || (((ledger.data as { page?: number; pageSize?: number; total?: number }).page ?? page) * ((ledger.data as { pageSize?: number }).pageSize ?? 20) >= ((ledger.data as { total?: number }).total ?? 0))}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
