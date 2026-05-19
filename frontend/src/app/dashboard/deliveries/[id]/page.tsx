"use client";

import { useParams } from "next/navigation";
import { CardSkeleton } from "@/components/ui/loading";
import { EmptyState, RetryState } from "@/components/feedback";
import { useDeliveryById } from "@/modules/sales/hooks";

export default function DeliveryDetailPage() {
  const params = useParams<{ id: string }>();
  const delivery = useDeliveryById(params.id);
  const row = delivery.data;

  if (delivery.isLoading) return <CardSkeleton />;
  if (delivery.error) return <RetryState message="Unable to load delivery details." onRetry={() => void delivery.refetch()} />;
  if (!row) return <EmptyState title="Delivery not found" description="This delivery may no longer be available." />;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">Delivery Detail</h2>
        <p className="text-sm text-slate-600">Dispatch: {row.dispatch?.vehicleNumber || row.dispatchId}</p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 text-sm">
        <p>Invoice: <strong>{row.dispatch?.sale?.invoiceNumber || "-"}</strong></p>
        <p>Customer: <strong>{row.dispatch?.sale?.customer?.name || "-"}</strong></p>
        <p>Delivered By: <strong>{row.deliveredByUser?.name || "-"}</strong></p>
        <p>Delivered At: <strong>{new Date(row.deliveredAt).toLocaleString()}</strong></p>
        <p>OTP: <strong>{row.deliveryOtp || "-"}</strong></p>
        <p>Proof: {row.deliveryPhotoUrl ? <a className="text-blue-700 underline" href={row.deliveryPhotoUrl} target="_blank">Open Proof</a> : <strong>-</strong>}</p>
      </section>
    </div>
  );
}
