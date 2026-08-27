"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { SettlementSummaryCard } from "@/components/finance/SettlementSummaryCard";
import { useCashiers } from "@/modules/cashier/hooks";
import { useCustomerSummary } from "@/modules/customer/hooks";
import { useCustomers } from "@/modules/master-data/hooks";
import { salesApi } from "@/modules/sales/api";
import { useCreateSale } from "@/modules/sales/hooks";
import { useAuthStore } from "@/store/auth.store";

type PaymentMode = "PAID" | "PARTIAL" | "DUE";
type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";

export default function NewMaterialSalePage() {
  const router = useRouter();
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const customers = useCustomers({ status: "ACTIVE", page: 1, pageSize: 200 });
  const { data: cashiers = [] } = useCashiers(activePlantId ? { plantId: activePlantId } : undefined);
  const createSale = useCreateSale();

  const [customerId, setCustomerId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [rate, setRate] = useState("");
  const [transportCharge, setTransportCharge] = useState("0");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("DUE");
  const [partialReceived, setPartialReceived] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [cashierId, setCashierId] = useState("");
  const [useAdvance, setUseAdvance] = useState(true);
  const [notes, setNotes] = useState("");
  const [transportNotes, setTransportNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const materialQuery = useQuery({
    queryKey: ["sales", "material-options", activePlantId ?? "none"],
    queryFn: () => salesApi.getSaleMaterials(activePlantId!),
    enabled: Boolean(activePlantId),
    staleTime: 10_000
  });
  const customerSummary = useCustomerSummary(customerId);
  const availableAdvance = Number(customerSummary.data?.availableAdvance ?? 0);
  const selectedMaterial = materialQuery.data?.find((row) => row.materialId === materialId);

  useEffect(() => {
    if (!selectedMaterial) return;
    if (!rate && selectedMaterial.defaultSaleRate) setRate(String(selectedMaterial.defaultSaleRate));
  }, [rate, selectedMaterial]);

  useEffect(() => {
    setCashierId("");
    setMaterialId("");
  }, [activePlantId]);

  const quantityNumber = Number(quantity || 0);
  const rateNumber = Number(rate || 0);
  const subtotal = Number.isFinite(quantityNumber * rateNumber) ? quantityNumber * rateNumber : 0;
  const transport = Math.max(0, Number(transportCharge || 0));
  const grandTotal = subtotal + transport;
  const advanceApplied = useAdvance ? Math.min(availableAdvance, grandTotal) : 0;
  const remainingAfterAdvance = Math.max(0, grandTotal - advanceApplied);
  const receivedAmount = paymentMode === "PAID"
    ? remainingAfterAdvance
    : paymentMode === "PARTIAL"
      ? Math.max(0, Number(partialReceived || 0))
      : 0;
  const dueAmount = Math.max(0, remainingAfterAdvance - receivedAmount);
  const availableStock = Number(selectedMaterial?.currentQuantity ?? 0);
  const averageCost = Number(selectedMaterial?.averageUnitCost ?? 0);
  const estimatedCost = selectedMaterial?.isTrusted ? quantityNumber * averageCost : null;
  const estimatedMargin = estimatedCost === null ? null : subtotal - estimatedCost;
  const stockAfter = availableStock - quantityNumber;

  const customerOptions = useMemo(() => (customers.data ?? []) as any[], [customers.data]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!activePlantId) return setError("Select an active plant before creating a sale.");
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return setError("Purchased-material sales require an internet connection so current stock and weighted-average cost can be verified safely.");
    }
    if (!customerId) return setError("Select a customer.");
    if (!selectedMaterial) return setError("Select a purchased material.");
    if (!selectedMaterial.isTrusted || selectedMaterial.costStatus !== "TRUSTED") {
      return setError("Confirm this material's inventory cost baseline before selling it directly.");
    }
    if (!Number.isFinite(quantityNumber) || quantityNumber <= 0) return setError("Quantity must be greater than zero.");
    if (!Number.isFinite(rateNumber) || rateNumber < 0) return setError("Selling rate must be zero or greater.");
    if (quantityNumber > availableStock) return setError(`Insufficient stock. Available ${availableStock} ${selectedMaterial.unitCode}.`);
    if (paymentMode === "PARTIAL" && (receivedAmount <= 0 || receivedAmount >= remainingAfterAdvance)) {
      return setError("For Partial payment, enter an amount greater than zero and lower than the remaining amount.");
    }
    if (receivedAmount > remainingAfterAdvance) return setError("Received amount cannot exceed the amount remaining after advance.");
    if (receivedAmount > 0 && !cashierId) return setError("Select a cashier/collector for the received amount.");

    try {
      const row = await createSale.mutateAsync({
        plantId: activePlantId,
        customerId,
        salesDate: new Date().toISOString(),
        idempotencyKey: crypto.randomUUID(),
        invoiceType: "NON_GST",
        transportCharge: transport,
        receivedAmount,
        useAdvance,
        items: [{ itemType: "MATERIAL", materialId, quantity: quantityNumber, rate: rateNumber }],
        ...(receivedAmount > 0 ? { paymentMethod, cashierId } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(transportNotes.trim() ? { transportNotes: transportNotes.trim() } : {})
      });
      router.push(`/dashboard/invoices/${row.id}`);
    } catch (err: any) {
      setError(err?.userMessage ?? err?.message ?? "Unable to create purchased-material sale.");
    }
  };

  return (
    <div className="space-y-4">
      <PageBackLink href="/dashboard/sales" label="Back to Sales" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">Sell Purchased Material</h2>
          <p className="mt-1 text-sm text-slate-600">Sell material from raw-material stock without affecting its production eligibility.</p>
        </div>
        <Link href="/dashboard/sales/new/material/settings" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          Material Sale Settings
        </Link>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Direct material resale is currently available for <strong>Non-GST entries only</strong>. GST material invoicing remains blocked until item-level HSN/tax/place-of-supply calculation is enabled; BrickOps will not reuse the old fixed 18% assumption.
      </div>

      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Customer</span>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
              <option value="">Select customer</option>
              {customerOptions.map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Purchased Material</span>
            <select value={materialId} onChange={(e) => { setMaterialId(e.target.value); setRate(""); }} required>
              <option value="">Select material</option>
              {(materialQuery.data ?? []).map((row) => (
                <option key={row.materialId} value={row.materialId}>
                  {row.name} — {row.currentQuantity} {row.unitCode}
                </option>
              ))}
            </select>
          </label>
        </div>

        {materialQuery.isLoading ? <p className="text-sm text-slate-500">Loading sellable materials…</p> : null}
        {!materialQuery.isLoading && (materialQuery.data?.length ?? 0) === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            No material is enabled for direct sale. Open <Link className="font-semibold text-orange-700 underline" href="/dashboard/sales/new/material/settings">Material Sale Settings</Link> to enable a material and confirm its cost baseline.
          </div>
        ) : null}

        {selectedMaterial ? (
          <div className="grid gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 md:grid-cols-4">
            <Metric label="Available Stock" value={`${selectedMaterial.currentQuantity} ${selectedMaterial.unitCode}`} />
            <Metric label="Cost Status" value={selectedMaterial.costStatus === "TRUSTED" ? "Confirmed" : "Needs confirmation"} />
            <Metric label="Average Cost" value={selectedMaterial.isTrusted ? `₹${averageCost.toFixed(2)} / ${selectedMaterial.unitCode}` : "Not trusted yet"} />
            <Metric label="Stock After Sale" value={`${Math.max(0, stockAfter).toFixed(3)} ${selectedMaterial.unitCode}`} danger={stockAfter < 0} />
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-3">
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Quantity {selectedMaterial ? `(${selectedMaterial.unitCode})` : ""}</span>
            <input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" required />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Selling Rate</span>
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0.00" required />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Transport Charge</span>
            <input inputMode="decimal" value={transportCharge} onChange={(e) => setTransportCharge(e.target.value)} placeholder="0.00" />
          </label>
        </div>

        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-4">
          <Metric label="Sale Value" value={`₹${subtotal.toFixed(2)}`} />
          <Metric label="Estimated COGS" value={estimatedCost === null ? "Cost confirmation required" : `₹${estimatedCost.toFixed(2)}`} />
          <Metric label="Estimated Gross Margin" value={estimatedMargin === null ? "—" : `₹${estimatedMargin.toFixed(2)}`} danger={estimatedMargin !== null && estimatedMargin < 0} />
          <Metric label="Grand Total" value={`₹${grandTotal.toFixed(2)}`} />
        </div>

        {availableAdvance > 0 ? (
          <label className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
            <input type="checkbox" checked={useAdvance} onChange={(e) => setUseAdvance(e.target.checked)} />
            Use available customer advance of ₹{availableAdvance.toFixed(2)} automatically (up to this sale total)
          </label>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-medium text-slate-700">Payment</span>
            <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}>
              <option value="DUE">Due</option>
              <option value="PARTIAL">Partial received now</option>
              <option value="PAID">Receive full remaining amount</option>
            </select>
          </label>
          {paymentMode === "PARTIAL" ? (
            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-700">Received Amount</span>
              <input inputMode="decimal" value={partialReceived} onChange={(e) => setPartialReceived(e.target.value)} />
            </label>
          ) : null}
          {receivedAmount > 0 ? (
            <>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-slate-700">Payment Method</span>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
                  <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option>
                </select>
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium text-slate-700">Cashier / Collector</span>
                <select value={cashierId} onChange={(e) => setCashierId(e.target.value)} required>
                  <option value="">Select cashier</option>
                  {cashiers.map((row: any) => <option key={row.id} value={row.id}>{row.user?.fullName ?? row.name ?? "Cashier"}</option>)}
                </select>
              </label>
            </>
          ) : null}
        </div>

        <SettlementSummaryCard
          grandTotal={grandTotal}
          advanceApplied={advanceApplied}
          receivedNow={receivedAmount}
          remainingDue={dueAmount}
        />

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Notes</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Transport Notes</span><textarea value={transportNotes} onChange={(e) => setTransportNotes(e.target.value)} rows={3} /></label>
        </div>

        <button
          type="submit"
          disabled={createSale.isPending || !selectedMaterial || !selectedMaterial.isTrusted}
          className="w-full rounded-xl bg-[#C2410C] px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {createSale.isPending ? "Saving sale…" : "Save Material Sale & Generate Invoice"}
        </button>
      </form>
    </div>
  );
}

function Metric({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return <div><div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div><div className={`mt-1 font-semibold ${danger ? "text-rose-700" : "text-slate-900"}`}>{value}</div></div>;
}
