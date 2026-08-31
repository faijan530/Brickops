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
import { salesApi, type GstTaxPreview, type PricingTaxMode } from "@/modules/sales/api";
import { useGstTaxPreview } from "@/modules/sales/gst-hooks";
import { useCreateSale } from "@/modules/sales/hooks";
import { useAuthStore } from "@/store/auth.store";

type PaymentMode = "PAID" | "PARTIAL" | "DUE";
type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
const n = (value: string | number | null | undefined) => Number(value ?? 0) || 0;

export default function NewMaterialSalePage() {
  const router = useRouter();
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const customers = useCustomers({ status: "ACTIVE", page: 1, pageSize: 200 });
  const { data: cashiers = [] } = useCashiers(activePlantId ? { plantId: activePlantId } : undefined);
  const createSale = useCreateSale();
  const taxPreviewMutation = useGstTaxPreview();

  const [customerId, setCustomerId] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [rate, setRate] = useState("");
  const [transportCharge, setTransportCharge] = useState("0");
  const [invoiceType, setInvoiceType] = useState<"GST" | "NON_GST">("NON_GST");
  const [pricingTaxMode, setPricingTaxMode] = useState<PricingTaxMode>("EXCLUSIVE_OF_TAX");
  const [taxPreview, setTaxPreview] = useState<GstTaxPreview | null>(null);
  const [taxPreviewError, setTaxPreviewError] = useState<string | null>(null);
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
    if (selectedMaterial && !rate && selectedMaterial.defaultSaleRate) setRate(String(selectedMaterial.defaultSaleRate));
  }, [rate, selectedMaterial]);
  useEffect(() => { setCashierId(""); setMaterialId(""); }, [activePlantId]);

  const quantityNumber = Number(quantity || 0);
  const rateNumber = Number(rate || 0);
  const subtotal = Number.isFinite(quantityNumber * rateNumber) ? quantityNumber * rateNumber : 0;
  const transport = Math.max(0, Number(transportCharge || 0));
  const canPreview = Boolean(activePlantId && customerId && selectedMaterial && quantityNumber > 0 && rateNumber >= 0 && transport >= 0);

  useEffect(() => {
    setTaxPreview(null);
    setTaxPreviewError(null);
    if (!canPreview || !activePlantId || !materialId) return;
    const timer = window.setTimeout(async () => {
      try {
        const result = await taxPreviewMutation.mutateAsync({
          plantId: activePlantId,
          customerId,
          salesDate: new Date().toISOString(),
          invoiceType,
          pricingTaxMode,
          transportCharge: transport,
          items: [{ itemType: "MATERIAL", materialId, quantity: quantityNumber, rate: rateNumber }]
        });
        setTaxPreview(result);
        setTaxPreviewError(null);
      } catch (err: any) {
        setTaxPreview(null);
        setTaxPreviewError(err?.userMessage ?? err?.message ?? "Unable to calculate GST preview.");
      }
    }, 300);
    return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlantId, canPreview, customerId, invoiceType, materialId, pricingTaxMode, quantityNumber, rateNumber, transport]);

  const grandTotal = taxPreview ? n(taxPreview.totalAmount) : subtotal + transport;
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

  const buildPreviewPayload = () => ({
    plantId: activePlantId!,
    customerId,
    salesDate: new Date().toISOString(),
    invoiceType,
    pricingTaxMode,
    transportCharge: transport,
    items: [{ itemType: "MATERIAL" as const, materialId, quantity: quantityNumber, rate: rateNumber }]
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!activePlantId) return setError("Select an active plant before creating a sale.");
    if (typeof navigator !== "undefined" && !navigator.onLine) return setError("Purchased-material sales require an internet connection so stock, cost and tax can be verified safely.");
    if (!customerId) return setError("Select a customer.");
    if (!selectedMaterial) return setError("Select a purchased material.");
    if (!selectedMaterial.isTrusted || selectedMaterial.costStatus !== "TRUSTED") return setError("Confirm this material's inventory cost baseline before selling it directly.");
    if (!Number.isFinite(quantityNumber) || quantityNumber <= 0) return setError("Quantity must be greater than zero.");
    if (!Number.isFinite(rateNumber) || rateNumber < 0) return setError("Selling rate must be zero or greater.");
    if (quantityNumber > availableStock) return setError(`Insufficient stock. Available ${availableStock} ${selectedMaterial.unitCode}.`);

    let finalPreview: GstTaxPreview;
    try {
      finalPreview = await taxPreviewMutation.mutateAsync(buildPreviewPayload());
      setTaxPreview(finalPreview);
      setTaxPreviewError(null);
    } catch (err: any) {
      return setError(err?.userMessage ?? err?.message ?? "Tax validation failed. Sale was not created.");
    }

    const finalTotal = n(finalPreview.totalAmount);
    const finalAdvance = useAdvance ? Math.min(availableAdvance, finalTotal) : 0;
    const finalRemaining = Math.max(0, finalTotal - finalAdvance);
    const finalReceived = paymentMode === "PAID" ? finalRemaining : paymentMode === "PARTIAL" ? Math.max(0, Number(partialReceived || 0)) : 0;
    if (paymentMode === "PARTIAL" && (finalReceived <= 0 || finalReceived >= finalRemaining)) return setError("For Partial payment, enter an amount greater than zero and lower than the remaining amount.");
    if (finalReceived > finalRemaining) return setError("Received amount cannot exceed the amount remaining after advance.");
    if (finalReceived > 0 && !cashierId) return setError("Select a cashier/collector for the received amount.");

    try {
      const row = await createSale.mutateAsync({
        ...buildPreviewPayload(),
        idempotencyKey: crypto.randomUUID(),
        receivedAmount: finalReceived,
        useAdvance,
        ...(finalReceived > 0 ? { paymentMethod, cashierId } : {}),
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
        <div><h2 className="text-3xl font-semibold tracking-tight text-slate-900">Sell Purchased Material</h2><p className="mt-1 text-sm text-slate-600">Direct resale with weighted-average costing and server-authoritative GST/Non-GST billing.</p></div>
        <div className="flex gap-2"><Link href="/dashboard/sales/gst-settings" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">GST Settings</Link><Link href="/dashboard/sales/new/material/settings" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Material Sale Settings</Link></div>
      </div>

      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        {taxPreviewError ? <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{taxPreviewError} {invoiceType === "GST" ? <Link href="/dashboard/sales/gst-settings" className="font-semibold underline">Open GST Settings</Link> : null}</div> : null}

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Customer</span><select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required><option value="">Select customer</option>{customerOptions.map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Purchased Material</span><select value={materialId} onChange={(e) => { setMaterialId(e.target.value); setRate(""); }} required><option value="">Select material</option>{(materialQuery.data ?? []).map((row) => <option key={row.materialId} value={row.materialId}>{row.name} — {row.currentQuantity} {row.unitCode}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Invoice Type</span><select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value as "GST" | "NON_GST")}><option value="NON_GST">Non-GST Invoice</option><option value="GST">GST Tax Invoice</option></select></label>
          {invoiceType === "GST" ? <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Price Entry</span><select value={pricingTaxMode} onChange={(e) => setPricingTaxMode(e.target.value as PricingTaxMode)}><option value="EXCLUSIVE_OF_TAX">Rate excludes GST</option><option value="INCLUSIVE_OF_TAX">Rate includes GST</option></select></label> : null}
        </div>

        {materialQuery.isLoading ? <p className="text-sm text-slate-500">Loading sellable materials…</p> : null}
        {!materialQuery.isLoading && (materialQuery.data?.length ?? 0) === 0 ? <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">No material is enabled for direct sale. Open <Link className="font-semibold text-orange-700 underline" href="/dashboard/sales/new/material/settings">Material Sale Settings</Link>.</div> : null}

        {selectedMaterial ? <div className="grid gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 md:grid-cols-4"><Metric label="Available Stock" value={`${selectedMaterial.currentQuantity} ${selectedMaterial.unitCode}`} /><Metric label="Cost Status" value={selectedMaterial.costStatus === "TRUSTED" ? "Confirmed" : "Needs confirmation"} /><Metric label="Average Cost" value={selectedMaterial.isTrusted ? `₹${averageCost.toFixed(2)} / ${selectedMaterial.unitCode}` : "Not trusted yet"} /><Metric label="Stock After Sale" value={`${Math.max(0, stockAfter).toFixed(3)} ${selectedMaterial.unitCode}`} danger={stockAfter < 0} /></div> : null}

        <div className="grid gap-4 md:grid-cols-3">
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Quantity {selectedMaterial ? `(${selectedMaterial.unitCode})` : ""}</span><input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" required /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Selling Rate</span><input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0.00" required /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Transport Charge</span><input inputMode="decimal" value={transportCharge} onChange={(e) => setTransportCharge(e.target.value)} placeholder="0.00" /></label>
        </div>

        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 md:grid-cols-4"><Metric label="Sale Value" value={`₹${subtotal.toFixed(2)}`} /><Metric label="Estimated COGS" value={estimatedCost === null ? "Cost confirmation required" : `₹${estimatedCost.toFixed(2)}`} /><Metric label="Estimated Gross Margin" value={estimatedMargin === null ? "—" : `₹${estimatedMargin.toFixed(2)}`} danger={estimatedMargin !== null && estimatedMargin < 0} /><Metric label="Grand Total" value={`₹${grandTotal.toFixed(2)}`} /></div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          <div className="mb-2 flex items-center justify-between"><strong>{taxPreviewMutation.isPending ? "Calculating tax…" : taxPreview ? "Server tax preview" : "Tax preview pending"}</strong>{taxPreview?.placeOfSupplyStateCode ? <span className="text-xs text-slate-500">Place of supply: {taxPreview.placeOfSupplyStateCode}</span> : null}</div>
          <div className="grid gap-2 md:grid-cols-4"><Metric label="Taxable Value" value={`₹${n(taxPreview?.taxableAmount ?? subtotal + transport).toFixed(2)}`} /><Metric label="GST Total" value={`₹${n(taxPreview?.gstAmount).toFixed(2)}`} /><Metric label="CGST / SGST" value={`₹${n(taxPreview?.cgstAmount).toFixed(2)} / ₹${n(taxPreview?.sgstAmount).toFixed(2)}`} /><Metric label="IGST" value={`₹${n(taxPreview?.igstAmount).toFixed(2)}`} /></div>
          {invoiceType === "GST" ? <p className="mt-3 text-xs text-slate-600">HSN: <strong>{taxPreview?.lines?.[0]?.hsnCode ?? selectedMaterial?.hsnCode ?? "Not configured"}</strong> · GST Rate: <strong>{taxPreview?.lines?.[0] ? `${n(taxPreview.lines[0].gstRate)}%` : selectedMaterial?.defaultGstRate ? `${selectedMaterial.defaultGstRate}%` : "Not configured"}</strong></p> : null}
        </div>

        {availableAdvance > 0 ? <label className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900"><input type="checkbox" checked={useAdvance} onChange={(e) => setUseAdvance(e.target.checked)} />Use available customer advance of ₹{availableAdvance.toFixed(2)} automatically (up to this sale total)</label> : null}

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Payment</span><select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}><option value="DUE">Due</option><option value="PARTIAL">Partial received now</option><option value="PAID">Receive full remaining amount</option></select></label>
          {paymentMode === "PARTIAL" ? <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Received Amount</span><input inputMode="decimal" value={partialReceived} onChange={(e) => setPartialReceived(e.target.value)} /></label> : null}
          {receivedAmount > 0 ? <><label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Payment Method</span><select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option></select></label><label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Cashier / Collector</span><select value={cashierId} onChange={(e) => setCashierId(e.target.value)} required><option value="">Select cashier</option>{cashiers.map((row: any) => <option key={row.id} value={row.id}>{row.user?.fullName ?? row.name ?? "Cashier"}</option>)}</select></label></> : null}
        </div>

        <SettlementSummaryCard grandTotal={grandTotal} advanceApplied={advanceApplied} receivedNow={receivedAmount} remainingDue={dueAmount} />
        <div className="grid gap-4 md:grid-cols-2"><label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Notes</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></label><label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Transport Notes</span><textarea value={transportNotes} onChange={(e) => setTransportNotes(e.target.value)} rows={3} /></label></div>
        <button type="submit" disabled={createSale.isPending || taxPreviewMutation.isPending || !selectedMaterial || !selectedMaterial.isTrusted} className="w-full rounded-xl bg-[#C2410C] px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{createSale.isPending ? "Saving sale…" : "Validate Tax, Save Sale & Generate Invoice"}</button>
      </form>
    </div>
  );
}

function Metric({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return <div><div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div><div className={`mt-1 font-semibold ${danger ? "text-rose-700" : "text-slate-900"}`}>{value}</div></div>;
}
