"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RetryState, EmptyState } from "@/components/feedback";
import { ButtonLoader, CardSkeleton } from "@/components/ui/loading";
import { useCreateDispatch, useSaleById, useSalesReplayWorker, useUpdateSaleStatus } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";

const transitionMap: Record<string, Array<{ label: string; next: "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "COMPLETED" | "CANCELLED" }>> = {
  DRAFT: [{ label: "Confirm", next: "CONFIRMED" }, { label: "Cancel", next: "CANCELLED" }],
  CONFIRMED: [{ label: "Cancel", next: "CANCELLED" }],
  DISPATCHED: [{ label: "Mark Delivered", next: "DELIVERED" }],
  DELIVERED: [{ label: "Complete", next: "COMPLETED" }],
  COMPLETED: [],
  CANCELLED: []
};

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
  const updateSaleStatus = useUpdateSaleStatus();
  const createDispatch = useCreateDispatch();
  const [error, setError] = useState<string | null>(null);
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [dispatchDate, setDispatchDate] = useState("");
  const [loadingNotes, setLoadingNotes] = useState("");

  const row = sale.data;
  const actions = useMemo(() => transitionMap[row?.salesStatus ?? "COMPLETED"] ?? [], [row?.salesStatus]);
  const latestDispatch = row?.dispatches?.[0];

  const safeMutate = async (fn: () => Promise<void>, queueItem: { kind: any; payload: Record<string, unknown> }) => {
    setError(null);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueue({ scopeKey, ...queueItem });
      return;
    }
    try {
      await fn();
    } catch (err: any) {
      setError(err?.userMessage ?? err?.message ?? "Operation failed");
    }
  };

  const doSaleTransition = (next: "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "COMPLETED" | "CANCELLED") =>
    safeMutate(
      async () => {
        await updateSaleStatus.mutateAsync({
          saleId,
          payload: {
            salesStatus: next,
            idempotencyKey: crypto.randomUUID()
          }
        });
      },
      {
        kind: "sale-status",
        payload: { saleId, salesStatus: next, idempotencyKey: crypto.randomUUID() }
      }
    );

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
          <p>Total: <strong>{row.totalAmount}</strong></p>
          <p>Due: <strong>{row.dueAmount}</strong></p>
          <p>Sales Date: <strong>{new Date(row.salesDate).toLocaleString()}</strong></p>
          <p>Delivery Date: <strong>{row.deliveryDate ? new Date(row.deliveryDate).toLocaleString() : "-"}</strong></p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Workflow Actions</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((action) => (
            <button key={action.next} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => void doSaleTransition(action.next)}>
              {action.label}
            </button>
          ))}
          {!actions.length ? <p className="text-sm text-slate-500">No further transitions allowed.</p> : null}
        </div>
      </section>

      {row.salesStatus === "CONFIRMED" && !latestDispatch ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-lg font-semibold text-slate-900">Create Dispatch</h3>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <input placeholder="Vehicle number" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())} />
            <input placeholder="Driver name" value={driverName} onChange={(e) => setDriverName(e.target.value)} />
            <input placeholder="Driver phone (optional)" value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} />
            <input type="datetime-local" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} />
            <textarea className="md:col-span-2" placeholder="Loading notes (optional)" value={loadingNotes} onChange={(e) => setLoadingNotes(e.target.value)} />
          </div>
          <ButtonLoader
            className="mt-3 onboard-btn-primary"
            isLoading={createDispatch.isPending}
            loadingText="Creating dispatch..."
            tone="light"
            type="button"
            onClick={() =>
              void safeMutate(
                async () => {
                  await createDispatch.mutateAsync({
                    saleId,
                    vehicleNumber,
                    driverName,
                    driverPhone: driverPhone || undefined,
                    dispatchDate: dispatchDate ? new Date(dispatchDate).toISOString() : new Date().toISOString(),
                    loadingNotes: loadingNotes || undefined,
                    idempotencyKey: crypto.randomUUID()
                  });
                },
                {
                  kind: "dispatch",
                  payload: {
                    saleId,
                    vehicleNumber,
                    driverName,
                    driverPhone: driverPhone || undefined,
                    dispatchDate: dispatchDate ? new Date(dispatchDate).toISOString() : new Date().toISOString(),
                    loadingNotes: loadingNotes || undefined,
                    idempotencyKey: crypto.randomUUID()
                  }
                }
              )
            }
          >
            Start Dispatch
          </ButtonLoader>
        </section>
      ) : null}

      {latestDispatch ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-lg font-semibold text-slate-900">Dispatch</h3>
          <p className="text-sm text-slate-600">Dispatch status: {latestDispatch.dispatchStatus}</p>
          <Link className="mt-3 inline-flex rounded-lg border border-slate-300 px-3 py-2 text-sm" href={`/dashboard/dispatches/${latestDispatch.id}`}>Open Dispatch Workspace</Link>
        </section>
      ) : null}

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
