"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RetryState, EmptyState } from "@/components/feedback";
import { ButtonLoader, CardSkeleton } from "@/components/ui/loading";
import { useCancelSale, useSaleById, useSalesReplayWorker } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";

export default function SaleDetailPage() {
  useSalesReplayWorker();
  const params = useParams<{ id: string }>();
  const saleId = params.id;
  const user = useAuthStore((s) => s.user);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const enqueue = useSalesStore((s) => s.enqueue);
  const queue = useSalesStore((s) => s.queue);
  const scopedQueue = useMemo(() => queue.filter((entry) => entry.scopeKey === scopeKey), [queue, scopeKey]);
  const sale = useSaleById(saleId);
  const cancelSale = useCancelSale();
  const [error, setError] = useState<string | null>(null);

  const row = sale.data;
  const itemRows = useMemo(() => row?.items ?? [], [row]);
  const totalQty = useMemo(
    () => itemRows.reduce((sum: number, item: any) => sum + Number(item.quantity ?? 0), 0),
    [itemRows]
  );
  const brickTypeLabel = useMemo(() => {
    if (!itemRows.length) return "-";
    const first = itemRows[0]?.brickSize?.name ?? "-";
    return itemRows.length > 1 ? `${first} +${itemRows.length - 1}` : first;
  }, [itemRows]);

  const doCancel = async () => {
    setError(null);
    const idempotencyKey = crypto.randomUUID();
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueue({ scopeKey, kind: "sale-cancel", payload: { saleId, idempotencyKey } });
      return;
    }
    try {
      await cancelSale.mutateAsync({ saleId, payload: { idempotencyKey } });
    } catch (err: any) {
      setError(err?.userMessage ?? err?.message ?? "Cancellation failed");
    }
  };

  if (sale.isLoading) return <CardSkeleton />;
  if (sale.error) return <RetryState message="Unable to load sale details." onRetry={() => void sale.refetch()} />;
  if (!row) return <EmptyState title="Sale not found" description="This sale may be unavailable or removed." />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Sale Detail</h2>
        <p className="text-sm text-slate-600">{row.invoiceNumber || "-"} • {row.customer?.name || "-"}</p>
      </div>
      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-2 md:grid-cols-2">
          <p>Status: <strong>{row.salesStatus}</strong></p>
          <p>Payment: <strong>{row.paymentStatus}</strong></p>
          <p>Brick Type: <strong>{brickTypeLabel}</strong></p>
          <p>Qty: <strong>{totalQty}</strong></p>
          <p>Total: <strong>{row.totalAmount}</strong></p>
          <p>Paid: <strong>{row.paidAmount}</strong></p>
          <p>Due: <strong>{row.dueAmount}</strong></p>
          {Number(row.transportCharge ?? 0) > 0 ? <p>Transportation: <strong>{row.transportCharge}</strong></p> : <p>Transportation: <strong>-</strong></p>}
          <p>Sales Date: <strong>{new Date(row.salesDate).toLocaleString()}</strong></p>
          <p>Invoice: <strong>{row.invoiceNumber || "-"}</strong></p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[1.4fr_0.8fr_0.8fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          <span>Brick Type</span><span>Qty</span><span>Rate</span><span>Amount</span>
        </div>
        {itemRows.length ? itemRows.map((item: any) => (
          <div key={item.id} className="grid grid-cols-[1.4fr_0.8fr_0.8fr_1fr] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
            <span>{item.brickSize?.name ?? "-"}</span>
            <span>{item.quantity}</span>
            <span>{item.rate}</span>
            <span>{item.amount}</span>
          </div>
        )) : <div className="p-4 text-sm text-slate-500">No sale items available.</div>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Actions</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link className="rounded-lg border border-slate-300 px-3 py-2 text-sm" href={`/dashboard/invoices/${saleId}`}>View Invoice</Link>
          <Link className="rounded-lg border border-slate-300 px-3 py-2 text-sm" href={`/dashboard/sales/${saleId}/ledger`}>View Sales Ledger</Link>
          {row.salesStatus === "COMPLETED" ? (
            <ButtonLoader className="rounded-lg border border-rose-300 px-3 py-2 text-sm text-rose-700" type="button" isLoading={cancelSale.isPending} loadingText="Cancelling..." onClick={() => void doCancel()}>
              Cancel Sale
            </ButtonLoader>
          ) : null}
        </div>
      </section>

      {!!scopedQueue.length ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-lg font-semibold text-slate-900">Offline Queue</h3>
          <div className="mt-3 space-y-2">
            {scopedQueue.map((item) => (
              <div key={item.localId} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <span>{item.kind} • {item.state} • queued {Math.max(0, Math.floor((Date.now() - item.createdAt) / 1000))}s ago</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

