"use client";

import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { CardSkeleton, ButtonLoader } from "@/components/ui/loading";
import { EmptyState, RetryState } from "@/components/feedback";
import { useCreateDelivery, useDispatchById, useSalesReplayWorker, useUpdateDispatchStatus } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";

export default function DispatchDetailPage() {
  useSalesReplayWorker();
  const params = useParams<{ id: string }>();
  const dispatchId = params.id;
  const user = useAuthStore((s) => s.user);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const enqueue = useSalesStore((s) => s.enqueue);
  const dispatch = useDispatchById(dispatchId);
  const status = useUpdateDispatchStatus();
  const confirmDelivery = useCreateDelivery();
  const [error, setError] = useState<string | null>(null);

  const row = dispatch.data;
  const latestDelivery = row?.deliveries?.[0];
  const queue = useSalesStore((s) => s.queue);
  const scopedQueue = useMemo(() => queue.filter((entry) => entry.scopeKey === scopeKey), [queue, scopeKey]);

  if (dispatch.isLoading) return <CardSkeleton />;
  if (dispatch.error) return <RetryState message="Unable to load dispatch details." onRetry={() => void dispatch.refetch()} />;
  if (!row) return <EmptyState title="Dispatch not found" description="This dispatch may be unavailable." />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Dispatch Detail</h2>
        <p className="text-sm text-slate-600">Sale: {row.sale?.invoiceNumber || row.saleId} • Plant: {row.plantId}</p>
      </div>
      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-sm">
        <p>Vehicle: <strong>{row.vehicleNumber}</strong></p>
        <p>Driver: <strong>{row.driverName}</strong></p>
        <p>Dispatch Date: <strong>{new Date(row.dispatchDate).toLocaleString()}</strong></p>
        <p>Status: <strong>{row.dispatchStatus}</strong></p>
        <p>Loading Notes: <strong>{row.loadingNotes || "-"}</strong></p>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Dispatch Status Workflow</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {row.dispatchStatus === "PENDING" ? (
            <button
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              onClick={() => status.mutate({ dispatchId: row.id, payload: { dispatchStatus: "LOADING", idempotencyKey: crypto.randomUUID() } })}
            >
              Mark Loading
            </button>
          ) : null}
          {(row.dispatchStatus === "PENDING" || row.dispatchStatus === "LOADING") ? (
            <button
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              onClick={() => status.mutate({ dispatchId: row.id, payload: { dispatchStatus: "IN_TRANSIT", idempotencyKey: crypto.randomUUID() } })}
            >
              Mark In Transit
            </button>
          ) : null}
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Delivery Confirmation</h3>
        {latestDelivery ? (
          <p className="mt-2 text-sm text-emerald-700">Delivery confirmed at {new Date(latestDelivery.deliveredAt).toLocaleString()}</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              <ButtonLoader
                className="onboard-btn-primary"
                isLoading={confirmDelivery.isPending}
                loadingText="Confirming..."
                tone="light"
                type="button"
                onClick={async () => {
                  if (typeof navigator !== "undefined" && !navigator.onLine) {
                    enqueue({
                      scopeKey,
                      kind: "delivery",
                      payload: { dispatchId: row.id, deliveredAt: new Date().toISOString(), idempotencyKey: crypto.randomUUID() }
                    });
                    return;
                  }
                  try {
                    await confirmDelivery.mutateAsync({
                      dispatchId: row.id,
                      deliveredAt: new Date().toISOString(),
                      idempotencyKey: crypto.randomUUID()
                    });
                  } catch (err: any) {
                    setError(err?.userMessage ?? err?.message ?? "Delivery confirmation failed");
                  }
                }}
              >
                Confirm Delivery
              </ButtonLoader>
            </div>
          </div>
        )}
      </section>
      {scopedQueue.length ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="text-lg font-semibold text-amber-900">Offline Queue</h3>
          <p className="mt-2 text-sm text-amber-800">Queued: {scopedQueue.filter((q) => q.state === "pending").length} • Syncing: {scopedQueue.filter((q) => q.state === "syncing").length} • Failed: {scopedQueue.filter((q) => q.state === "failed").length}</p>
        </section>
      ) : null}
    </div>
  );
}
