"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ButtonLoader } from "@/components/ui/loading";
import { useBricks, useCustomers } from "@/modules/master-data/hooks";
import { useCreateSale, useFinishedStockAvailability } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";

type PaymentMode = "PAID" | "PARTIAL" | "DUE";

export default function NewSalePage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const enqueue = useSalesStore((s) => s.enqueue);
  const createSale = useCreateSale();
  const customers = useCustomers({ status: "ACTIVE", page: 1, pageSize: 200 });
  const bricks = useBricks();

  const [customerId, setCustomerId] = useState("");
  const [brickSizeId, setBrickSizeId] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [rate, setRate] = useState("0");
  const [salesDate, setSalesDate] = useState(new Date().toISOString().slice(0, 16));
  const [deliveryDate, setDeliveryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [invoiceType, setInvoiceType] = useState<"GST" | "NON_GST">("GST");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("DUE");
  const [receivedAmount, setReceivedAmount] = useState("0");
  const [error, setError] = useState<string | null>(null);

  const calculation = useMemo(() => {
    const qty = Number(quantity) || 0;
    const unitRate = Number(rate) || 0;
    const subtotal = qty * unitRate;
    const gstAmount = invoiceType === "GST" ? subtotal * 0.18 : 0;
    const total = subtotal + gstAmount;
    const paid = paymentMode === "DUE" ? 0 : Math.max(0, Number(receivedAmount) || 0);
    const due = total - paid;
    return { subtotal, gstAmount, total, paid, due };
  }, [invoiceType, paymentMode, quantity, rate, receivedAmount]);

  const availability = useFinishedStockAvailability(activePlantId || undefined, brickSizeId ? [brickSizeId] : []);
  const availableQty = Number(availability.data?.[0]?.availableQuantity ?? 0);
  const requestedQty = Number(quantity || 0);
  const projectedRemaining = Number.isFinite(requestedQty) ? availableQty - requestedQty : availableQty;
  const hasInsufficientStock = requestedQty > 0 && projectedRemaining < 0;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!activePlantId) {
      setError("Select an active plant before creating a sale.");
      return;
    }
    if (!customerId || !brickSizeId) {
      setError("Customer and brick are required.");
      return;
    }
    if (calculation.paid > calculation.total) {
      setError("Paid amount cannot exceed total amount.");
      return;
    }
    if (hasInsufficientStock) {
      setError(`Insufficient stock. Available ${availableQty}, requested ${requestedQty}.`);
      return;
    }
    const payload = {
      plantId: activePlantId,
      customerId,
      salesDate: new Date(salesDate).toISOString(),
      deliveryDate: deliveryDate ? new Date(deliveryDate).toISOString() : undefined,
      notes: notes || undefined,
      idempotencyKey: crypto.randomUUID(),
      initialStatus: "CONFIRMED",
      invoiceType,
      receivedAmount: paymentMode === "DUE" ? 0 : Number(receivedAmount || "0"),
      items: [{ brickSizeId, quantity: Number(quantity), rate: Number(rate) }]
    };

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueue({ scopeKey, kind: "sale", payload });
        router.push("/dashboard/sales");
        return;
      }
      const row = await createSale.mutateAsync(payload);
      router.push(`/dashboard/sales/${row.id}`);
    } catch (err: any) {
      setError(err?.userMessage ?? err?.message ?? "Unable to create sale");
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">New Sale</h2>
        <p className="text-sm text-slate-600">Touch-friendly entry for loading-yard and dispatch operators.</p>
      </div>

      <form className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4" onSubmit={onSubmit}>
        {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>Customer</span>
            <select required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer</option>
              {(customers.data ?? []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span>Brick Size</span>
            <select required value={brickSizeId} onChange={(e) => setBrickSizeId(e.target.value)}>
              <option value="">Select brick</option>
              {(bricks.data ?? []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span>Quantity</span>
            <input inputMode="numeric" min={1} required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span>Rate</span>
            <input inputMode="decimal" min={0} required value={rate} onChange={(e) => setRate(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span>Sales Date</span>
            <input type="datetime-local" required value={salesDate} onChange={(e) => setSalesDate(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span>Delivery Date</span>
            <input type="datetime-local" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span>Invoice Type</span>
            <select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value as "GST" | "NON_GST")}>
              <option value="GST">GST</option>
              <option value="NON_GST">NON_GST</option>
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span>Payment Mode</span>
            <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}>
              <option value="PAID">Fully Paid</option>
              <option value="PARTIAL">Partial</option>
              <option value="DUE">Due</option>
            </select>
          </label>
          {paymentMode !== "DUE" ? (
            <label className="space-y-1 text-sm md:col-span-2">
              <span>Paid Amount</span>
              <input inputMode="decimal" min={0} value={receivedAmount} onChange={(e) => setReceivedAmount(e.target.value)} />
            </label>
          ) : null}
          <label className="space-y-1 text-sm md:col-span-2">
            <span>Notes</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </label>
        </div>

        {brickSizeId ? (
          <section
            className={`rounded-xl border p-3 text-sm ${
              hasInsufficientStock ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <div className="grid gap-2 md:grid-cols-3">
              <p>
                Live Available Stock: <strong>{availability.isLoading ? "Loading..." : availableQty}</strong>
              </p>
              <p>
                Requested Quantity: <strong>{requestedQty || 0}</strong>
              </p>
              <p>
                Projected Remaining: <strong>{availability.isLoading ? "-" : projectedRemaining}</strong>
              </p>
            </div>
            {hasInsufficientStock ? (
              <p className="mt-2 text-xs font-medium">
                Cannot confirm sale: requested quantity exceeds available finished stock. Reduce quantity to prevent negative stock.
              </p>
            ) : null}
          </section>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
          <div className="grid gap-1 md:grid-cols-2">
            <p>Subtotal: <strong>{calculation.subtotal.toFixed(2)}</strong></p>
            <p>GST: <strong>{calculation.gstAmount.toFixed(2)}</strong></p>
            <p>Total: <strong>{calculation.total.toFixed(2)}</strong></p>
            <p>Due: <strong>{Math.max(0, calculation.due).toFixed(2)}</strong></p>
          </div>
        </section>

        <div className="flex justify-end gap-2">
          <button className="onboard-btn-secondary" type="button" onClick={() => router.push("/dashboard/sales")}>Cancel</button>
          <ButtonLoader className="onboard-btn-primary" type="submit" isLoading={createSale.isPending} loadingText="Creating sale...">Create Sale</ButtonLoader>
        </div>
      </form>
    </div>
  );
}
