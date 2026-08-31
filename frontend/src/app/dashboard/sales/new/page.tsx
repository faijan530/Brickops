"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { ButtonLoader } from "@/components/ui/loading";
import { useBricks, useCreateCustomer, useCustomers } from "@/modules/master-data/hooks";
import { useCreateSale, useFinishedStockAvailability } from "@/modules/sales/hooks";
import { useGstTaxPreview } from "@/modules/sales/gst-hooks";
import type { GstTaxPreview, PricingTaxMode } from "@/modules/sales/api";
import { useCustomerSummary } from "@/modules/customer/hooks";
import { SettlementSummaryCard } from "@/components/finance/SettlementSummaryCard";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";
import { useCashiers } from "@/modules/cashier/hooks";

type PaymentMode = "PAID" | "PARTIAL" | "DUE";
type SelectOption = { value: string; label: string };

const n = (value: string | number | null | undefined) => Number(value ?? 0) || 0;

export default function NewSalePage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const enqueue = useSalesStore((s) => s.enqueue);
  const createSale = useCreateSale();
  const taxPreviewMutation = useGstTaxPreview();
  const createCustomer = useCreateCustomer();
  const customers = useCustomers({ status: "ACTIVE", page: 1, pageSize: 200 });
  const bricks = useBricks();

  const [customerId, setCustomerId] = useState("");
  const [brickSizeId, setBrickSizeId] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [rate, setRate] = useState("0");
  const [totalValue, setTotalValue] = useState("0");
  const [salesDate, setSalesDate] = useState(new Date().toISOString().slice(0, 16));
  const [notes, setNotes] = useState("");
  const [transportCharge, setTransportCharge] = useState("0");
  const [transportNotes, setTransportNotes] = useState("");
  const [invoiceType, setInvoiceType] = useState<"GST" | "NON_GST">("NON_GST");
  const [pricingTaxMode, setPricingTaxMode] = useState<PricingTaxMode>("EXCLUSIVE_OF_TAX");
  const [taxPreview, setTaxPreview] = useState<GstTaxPreview | null>(null);
  const [taxPreviewError, setTaxPreviewError] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("DUE");
  const [receivedAmount, setReceivedAmount] = useState("0");
  const [cashierId, setCashierId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("CASH");
  const [error, setError] = useState<string | null>(null);
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [customerDistrict, setCustomerDistrict] = useState("");
  const [customerState, setCustomerState] = useState("");
  const [customerGstin, setCustomerGstin] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerError, setCustomerError] = useState<string | null>(null);

  const customerSummaryQuery = useCustomerSummary(customerId);
  const availableAdvance = Number(customerSummaryQuery.data?.availableAdvance ?? 0);
  const [useAdvance, setUseAdvance] = useState(true);
  const [advanceChoice, setAdvanceChoice] = useState<"DUE" | "RECEIVE_NOW">("DUE");

  useEffect(() => {
    if (availableAdvance > 0) setUseAdvance(true);
  }, [availableAdvance, customerId]);

  const { data: cashiers = [] } = useCashiers(activePlantId ? { plantId: activePlantId } : undefined);
  useEffect(() => setCashierId(""), [activePlantId]);

  const quantityValue = Number(quantity);
  const rateValue = Number(rate);
  const totalValueNumber = Number(totalValue);
  const quantityError = !quantity.trim()
    ? "Quantity is required."
    : !Number.isFinite(quantityValue) || quantityValue <= 0 || !Number.isInteger(quantityValue)
      ? "Quantity must be a whole number greater than zero."
      : null;
  const rateError = !rate.trim()
    ? "Rate is required."
    : !Number.isFinite(rateValue) || rateValue <= 0
      ? "Rate must be greater than zero."
      : null;
  const totalValueError = !totalValue.trim()
    ? "Total value is required."
    : !Number.isFinite(totalValueNumber) || totalValueNumber <= 0
      ? "Total value must be greater than zero."
      : null;

  const canPreview = Boolean(
    activePlantId && customerId && brickSizeId && !quantityError && !rateError && Number(transportCharge || 0) >= 0
  );

  useEffect(() => {
    setTaxPreview(null);
    setTaxPreviewError(null);
    if (!canPreview || !activePlantId) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const timer = window.setTimeout(async () => {
      try {
        const result = await taxPreviewMutation.mutateAsync({
          plantId: activePlantId,
          customerId,
          salesDate: new Date(salesDate).toISOString(),
          invoiceType,
          pricingTaxMode,
          transportCharge: Number(transportCharge || 0),
          items: [{ itemType: "FINISHED_GOOD", brickSizeId, quantity: quantityValue, rate: rateValue }]
        });
        setTaxPreview(result);
        setTaxPreviewError(null);
      } catch (err: any) {
        setTaxPreview(null);
        setTaxPreviewError(err?.userMessage ?? err?.message ?? "Unable to calculate GST preview.");
      }
    }, 300);
    return () => window.clearTimeout(timer);
  // mutateAsync is stable from react-query; excluding the mutation object avoids preview loops.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePlantId, brickSizeId, canPreview, customerId, invoiceType, pricingTaxMode, quantityValue, rateValue, salesDate, transportCharge]);

  const calculation = useMemo(() => {
    const fallbackItems = Number(totalValue) || 0;
    const fallbackTransport = Math.max(0, Number(transportCharge) || 0);
    const grandTotal = taxPreview ? n(taxPreview.totalAmount) : fallbackItems + fallbackTransport;
    const paid = paymentMode === "DUE" ? 0 : Math.max(0, Number(receivedAmount) || 0);
    return {
      materialTotal: taxPreview ? n(taxPreview.subtotalAmount) : fallbackItems,
      transportation: taxPreview ? n(taxPreview.transportCharge) : fallbackTransport,
      taxableAmount: taxPreview ? n(taxPreview.taxableAmount) : fallbackItems + fallbackTransport,
      gstAmount: taxPreview ? n(taxPreview.gstAmount) : 0,
      cgstAmount: taxPreview ? n(taxPreview.cgstAmount) : 0,
      sgstAmount: taxPreview ? n(taxPreview.sgstAmount) : 0,
      igstAmount: taxPreview ? n(taxPreview.igstAmount) : 0,
      grandTotal,
      paid,
      due: grandTotal - paid
    };
  }, [paymentMode, receivedAmount, taxPreview, totalValue, transportCharge]);

  useEffect(() => {
    if (paymentMode === "DUE") {
      setCashierId("");
      setPaymentMethod("CASH");
      setReceivedAmount("0");
    } else if (paymentMode === "PAID") {
      setReceivedAmount(calculation.grandTotal.toFixed(2));
    }
  }, [calculation.grandTotal, paymentMode]);

  const isAdvanceApplicable = useAdvance && availableAdvance > 0;
  const advanceApplyAmount = isAdvanceApplicable ? Math.min(availableAdvance, calculation.grandTotal) : 0;
  const remainingAfterAdvance = isAdvanceApplicable ? Math.max(0, calculation.grandTotal - advanceApplyAmount) : calculation.grandTotal;

  const availability = useFinishedStockAvailability(activePlantId || undefined, brickSizeId ? [brickSizeId] : []);
  const availableQty = Number(availability.data?.[0]?.availableQuantity ?? 0);
  const requestedQty = Number(quantity || 0);
  const projectedRemaining = Number.isFinite(requestedQty) ? availableQty - requestedQty : availableQty;
  const hasInsufficientStock = requestedQty > 0 && projectedRemaining < 0;

  const buildPreviewPayload = () => ({
    plantId: activePlantId!,
    customerId,
    salesDate: new Date(salesDate).toISOString(),
    invoiceType,
    pricingTaxMode,
    transportCharge: Number(transportCharge || 0),
    items: [{ itemType: "FINISHED_GOOD" as const, brickSizeId, quantity: Number(quantity), rate: Number(rate) }]
  });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!activePlantId) return setError("Select an active plant before creating a sale.");
    if (!customerId || !brickSizeId) return setError("Customer and brick are required.");
    if (quantityError) return setError(quantityError);
    if (rateError) return setError(rateError);
    if (totalValueError) return setError(totalValueError);
    if (Number(transportCharge || "0") < 0) return setError("Transportation charge cannot be negative.");
    if (hasInsufficientStock) return setError(`Insufficient stock. Available ${availableQty}, requested ${requestedQty}.`);

    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    if (offline && invoiceType === "GST") {
      return setError("GST billing requires online tax validation. Connect to the internet and try again.");
    }

    let confirmedTotal = calculation.grandTotal;
    if (!offline) {
      try {
        const finalPreview = await taxPreviewMutation.mutateAsync(buildPreviewPayload());
        setTaxPreview(finalPreview);
        setTaxPreviewError(null);
        confirmedTotal = n(finalPreview.totalAmount);
      } catch (err: any) {
        return setError(err?.userMessage ?? err?.message ?? "Tax validation failed. Sale was not created.");
      }
    }

    let finalReceivedAmount = 0;
    const finalAdvanceApply = isAdvanceApplicable ? Math.min(availableAdvance, confirmedTotal) : 0;
    const finalRemaining = Math.max(0, confirmedTotal - finalAdvanceApply);
    if (isAdvanceApplicable) {
      finalReceivedAmount = finalRemaining > 0 && advanceChoice === "RECEIVE_NOW" ? finalRemaining : 0;
    } else {
      finalReceivedAmount = paymentMode === "DUE" ? 0 : paymentMode === "PAID" ? confirmedTotal : Number(receivedAmount || 0);
    }

    if (finalReceivedAmount > confirmedTotal) return setError("Paid amount cannot exceed grand total amount.");
    if (finalReceivedAmount > 0 && !cashierId) return setError("Cashier is required when receiving amount greater than 0.");

    const payload = {
      ...buildPreviewPayload(),
      notes: notes || undefined,
      transportNotes: transportNotes || undefined,
      idempotencyKey: crypto.randomUUID(),
      receivedAmount: finalReceivedAmount,
      ...(isAdvanceApplicable ? { useAdvance: true } : {}),
      ...(finalReceivedAmount > 0 ? { cashierId, paymentMethod } : {})
    };

    try {
      if (offline) {
        enqueue({ scopeKey, kind: "sale", payload });
        router.push("/dashboard/sales");
        return;
      }
      const row = await createSale.mutateAsync(payload);
      router.push(`/dashboard/invoices/${row.id}`);
    } catch (err: any) {
      setError(err?.userMessage ?? err?.message ?? "Unable to create sale");
    }
  };

  const handleCreateCustomer = async () => {
    setCustomerError(null);
    if (!customerName.trim()) return setCustomerError("Customer name is required.");
    if (invoiceType === "GST" && !customerState.trim()) {
      return setCustomerError("State is required for GST invoices.");
    }
    try {
      const created = await createCustomer.mutateAsync({
        name: customerName.trim(),
        mobile: customerMobile.trim() || undefined,
        district: customerDistrict.trim() || undefined,
        state: customerState.trim() || undefined,
        gstin: customerGstin.trim().toUpperCase() || undefined,
        address: customerAddress.trim() || undefined,
        idempotencyKey: crypto.randomUUID()
      });
      setCustomerId(created.id);
      setCustomerName("");
      setCustomerMobile("");
      setCustomerDistrict("");
      setCustomerState("");
      setCustomerGstin("");
      setCustomerAddress("");
      setShowNewCustomer(false);
    } catch (err: any) {
      setCustomerError(err?.userMessage ?? err?.message ?? "Unable to create customer.");
    }
  };

  const updateTotalFromValues = (nextQuantity: string, nextRate: string) => {
    const nextQuantityValue = Number(nextQuantity);
    const nextRateValue = Number(nextRate);
    if (!nextQuantity.trim() || !nextRate.trim() || !Number.isFinite(nextQuantityValue) || !Number.isFinite(nextRateValue)) return setTotalValue("");
    setTotalValue((nextQuantityValue * nextRateValue).toString());
  };
  const handleQuantityChange = (value: string) => { setQuantity(value); updateTotalFromValues(value, rate); };
  const handleRateChange = (value: string) => { setRate(value); updateTotalFromValues(quantity, value); };
  const handleTotalValueChange = (value: string) => {
    setTotalValue(value);
    const nextTotalValue = Number(value);
    if (!quantity.trim() || !value.trim() || !Number.isFinite(quantityValue) || quantityValue <= 0 || !Number.isFinite(nextTotalValue)) return;
    setRate((nextTotalValue / quantityValue).toString());
  };

  const customerOptions: SelectOption[] = useMemo(
    () => [{ value: "", label: "Select customer" }, ...((customers.data ?? []).map((row: any) => ({ value: row.id, label: row.name })) as SelectOption[])],
    [customers.data]
  );
  const brickOptions: SelectOption[] = useMemo(
    () => [{ value: "", label: "Select brick" }, ...((bricks.data ?? []).map((row: any) => ({ value: row.id, label: row.name })) as SelectOption[])],
    [bricks.data]
  );
  const invoiceTypeOptions: SelectOption[] = [{ value: "GST", label: "GST Tax Invoice" }, { value: "NON_GST", label: "Non-GST Invoice" }];
  const pricingOptions: SelectOption[] = [{ value: "EXCLUSIVE_OF_TAX", label: "Rate excludes GST" }, { value: "INCLUSIVE_OF_TAX", label: "Rate includes GST" }];
  const paymentModeOptions: SelectOption[] = [{ value: "PAID", label: "Fully Paid" }, { value: "PARTIAL", label: "Partial" }, { value: "DUE", label: "Due" }];
  const cashierOptionsForSelect: SelectOption[] = useMemo(
    () => [{ value: "", label: "Select cashier" }, ...(cashiers.map((c: any) => ({ value: c.id, label: `${c.user?.fullName || "No User"} (${c.plant?.name || "No Plant"})` })) as SelectOption[])],
    [cashiers]
  );
  const paymentMethodOptions: SelectOption[] = [
    { value: "CASH", label: "CASH" }, { value: "UPI", label: "UPI" }, { value: "BANK_TRANSFER", label: "BANK_TRANSFER" }, { value: "CHEQUE", label: "CHEQUE" }
  ];

  return (
    <div className="space-y-4">
      <PageBackLink href="/dashboard/sales" label="Back to Sales" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-4xl font-semibold tracking-tight text-[#0F172A]">New Sale</h2>
          <p className="text-sm text-slate-600">GST and Non-GST totals are calculated by the server before posting.</p>
        </div>
        <Link href="/dashboard/sales/gst-settings" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">GST Settings</Link>
      </div>

      <form className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4" onSubmit={onSubmit}>
        {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
        {taxPreviewError ? <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{taxPreviewError} {invoiceType === "GST" ? <Link className="font-semibold underline" href="/dashboard/sales/gst-settings">Open GST Settings</Link> : null}</div> : null}
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>Customer</span>
            <InlineSelect required value={customerId} onChange={setCustomerId} options={customerOptions} placeholder="Select customer" />
            <button type="button" className="rounded-xl border border-[#C2410C] px-4 py-2 text-sm font-medium text-[#C2410C]" onClick={() => { setShowNewCustomer((current) => !current); setCustomerError(null); }}>
              {showNewCustomer ? "Use Existing Customer" : "Add Customer"}
            </button>
          </label>
          <label className="space-y-1 text-sm"><span>Brick Size</span><InlineSelect required value={brickSizeId} onChange={setBrickSizeId} options={brickOptions} placeholder="Select brick" /></label>
          {showNewCustomer ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:col-span-2 md:grid-cols-2">
              {customerError ? <div className="md:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{customerError}</div> : null}
              <label className="space-y-1 text-sm"><span>Customer Name</span><input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Enter customer name" /></label>
              <label className="space-y-1 text-sm"><span>Mobile (Optional)</span><input value={customerMobile} onChange={(e) => setCustomerMobile(e.target.value)} placeholder="Enter mobile number" /></label>
              <label className="space-y-1 text-sm"><span>District (Optional)</span><input value={customerDistrict} onChange={(e) => setCustomerDistrict(e.target.value)} placeholder="Enter district" /></label>
              <label className="space-y-1 text-sm"><span>State {invoiceType === "GST" ? "(Required for GST)" : "(Optional)"}</span><input value={customerState} onChange={(e) => setCustomerState(e.target.value)} placeholder="Enter state" /></label>
              <label className="space-y-1 text-sm"><span>GSTIN (Optional)</span><input value={customerGstin} onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())} placeholder="Enter GSTIN (optional)" /></label>
              <label className="space-y-1 text-sm"><span>Address (Optional)</span><input value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} placeholder="Enter address" /></label>
              <div className="flex justify-end md:col-span-2"><ButtonLoader className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700" type="button" isLoading={createCustomer.isPending} loadingText="Adding customer..." onClick={handleCreateCustomer} tone="neutral">Save Customer</ButtonLoader></div>
            </div>
          ) : null}
          <div className="grid gap-3 md:col-span-2 md:grid-cols-3">
            <label className="space-y-1 text-sm"><span>Quantity</span><input inputMode="numeric" min={1} step={1} required value={quantity} onChange={(e) => handleQuantityChange(e.target.value)} />{quantityError ? <span className="block text-xs text-rose-600">{quantityError}</span> : null}</label>
            <label className="space-y-1 text-sm"><span>Rate</span><input inputMode="decimal" min={0} required value={rate} onChange={(e) => handleRateChange(e.target.value)} />{rateError ? <span className="block text-xs text-rose-600">{rateError}</span> : null}</label>
            <label className="space-y-1 text-sm"><span>Total Value</span><input inputMode="decimal" min={0} required value={totalValue} onChange={(e) => handleTotalValueChange(e.target.value)} />{totalValueError ? <span className="block text-xs text-rose-600">{totalValueError}</span> : null}</label>
          </div>
          <label className="space-y-1 text-sm"><span>Transportation Charge (Optional)</span><input inputMode="decimal" min={0} value={transportCharge} onChange={(e) => setTransportCharge(e.target.value)} /></label>
          <label className="space-y-1 text-sm"><span>Sales Date</span><input type="datetime-local" required value={salesDate} onChange={(e) => setSalesDate(e.target.value)} /></label>
          <label className="space-y-1 text-sm"><span>Invoice Type</span><InlineSelect value={invoiceType} onChange={(v) => setInvoiceType(v as "GST" | "NON_GST")} options={invoiceTypeOptions} placeholder="Select invoice type" /></label>
          {invoiceType === "GST" ? <label className="space-y-1 text-sm"><span>Price Entry</span><InlineSelect value={pricingTaxMode} onChange={(v) => setPricingTaxMode(v as PricingTaxMode)} options={pricingOptions} placeholder="Select tax pricing" /></label> : null}

          {availableAdvance > 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between"><div><span className="text-xs font-bold uppercase tracking-wider text-amber-800">Customer Advance Available</span><p className="text-lg font-bold text-amber-900 font-mono">₹{new Intl.NumberFormat("en-IN").format(availableAdvance)}</p></div><label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-amber-300 text-xs font-bold text-amber-900 shadow-sm"><input type="checkbox" className="rounded border-amber-400 text-amber-600 focus:ring-amber-500 h-4 w-4" checked={useAdvance} onChange={(e) => setUseAdvance(e.target.checked)} /><span>Use Customer Advance</span></label></div>
              {useAdvance && remainingAfterAdvance > 0 ? <div className="space-y-2 pt-2 border-t border-amber-200/60"><p className="text-xs font-semibold text-amber-900">Advance clears ₹{new Intl.NumberFormat("en-IN").format(advanceApplyAmount)}. Remaining ₹{new Intl.NumberFormat("en-IN").format(remainingAfterAdvance)}:</p><div className="flex flex-wrap gap-3"><label className="flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer"><input type="radio" name="custAdvanceSplit" value="DUE" checked={advanceChoice === "DUE"} onChange={() => setAdvanceChoice("DUE")} /><span>Keep as Customer Due</span></label><label className="flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer"><input type="radio" name="custAdvanceSplit" value="RECEIVE_NOW" checked={advanceChoice === "RECEIVE_NOW"} onChange={() => setAdvanceChoice("RECEIVE_NOW")} /><span>Receive Now</span></label></div></div> : null}
            </div>
          ) : null}

          <div className="md:col-span-2"><SettlementSummaryCard totalAmount={calculation.grandTotal} advanceApplied={isAdvanceApplicable ? advanceApplyAmount : 0} paidOrReceivedNow={isAdvanceApplicable ? (remainingAfterAdvance > 0 && advanceChoice === "RECEIVE_NOW" ? remainingAfterAdvance : 0) : calculation.paid} remainingDue={isAdvanceApplicable ? (remainingAfterAdvance > 0 && advanceChoice === "DUE" ? remainingAfterAdvance : 0) : Math.max(0, calculation.due)} mode="SALE" /></div>

          {!isAdvanceApplicable ? <><label className="space-y-1 text-sm"><span>Payment Mode</span><InlineSelect value={paymentMode} onChange={(v) => setPaymentMode(v as PaymentMode)} options={paymentModeOptions} placeholder="Select payment mode" /></label>{paymentMode !== "DUE" ? <><label className="space-y-1 text-sm"><span>Paid Amount</span><input inputMode="decimal" min={0} value={receivedAmount} disabled={paymentMode === "PAID"} onChange={(e) => setReceivedAmount(e.target.value)} className={paymentMode === "PAID" ? "bg-slate-100 text-slate-500 cursor-not-allowed" : ""} /></label><label className="space-y-1 text-sm"><span>Payment Method</span><InlineSelect value={paymentMethod} onChange={(v) => setPaymentMethod(v as any)} options={paymentMethodOptions} placeholder="Select Payment Method" /></label><label className="space-y-1 text-sm"><span>Cashier</span><InlineSelect value={cashierId} onChange={setCashierId} options={cashierOptionsForSelect} placeholder="Select Cashier" /></label></> : null}</> : isAdvanceApplicable && remainingAfterAdvance > 0 && advanceChoice === "RECEIVE_NOW" ? <><label className="space-y-1 text-sm"><span>Payment Method</span><InlineSelect value={paymentMethod} onChange={(v) => setPaymentMethod(v as any)} options={paymentMethodOptions} placeholder="Select Payment Method" /></label><label className="space-y-1 text-sm"><span>Cashier</span><InlineSelect value={cashierId} onChange={setCashierId} options={cashierOptionsForSelect} placeholder="Select Cashier" /></label></> : null}
          <label className="space-y-1 text-sm md:col-span-2"><span>Transportation Notes (Optional)</span><textarea value={transportNotes} onChange={(e) => setTransportNotes(e.target.value)} rows={2} maxLength={1000} /></label>
          <label className="space-y-1 text-sm md:col-span-2"><span>Notes</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} /></label>
        </div>

        {brickSizeId ? <section className={`rounded-xl border p-3 text-sm ${hasInsufficientStock ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}><div className="grid gap-2 md:grid-cols-3"><p>Live Available Stock: <strong>{availability.isLoading ? "Loading..." : availableQty}</strong></p><p>Requested Quantity: <strong>{requestedQty || 0}</strong></p><p>Projected Remaining: <strong>{availability.isLoading ? "-" : projectedRemaining}</strong></p></div>{hasInsufficientStock ? <p className="mt-2 text-xs font-medium">Cannot create sale: requested quantity exceeds available finished stock.</p> : null}</section> : null}

        <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
          <div className="mb-2 flex items-center justify-between gap-2"><strong>{taxPreviewMutation.isPending ? "Calculating tax..." : taxPreview ? "Server tax preview" : "Sale estimate"}</strong>{taxPreview?.placeOfSupplyStateCode ? <span className="text-xs text-slate-500">Place of supply: {taxPreview.placeOfSupplyStateCode}</span> : null}</div>
          <div className="grid gap-1 md:grid-cols-2">
            <p>Brick Value: <strong>{calculation.materialTotal.toFixed(2)}</strong></p><p>Transport Charge: <strong>{calculation.transportation.toFixed(2)}</strong></p><p>Taxable Amount: <strong>{calculation.taxableAmount.toFixed(2)}</strong></p><p>GST Total: <strong>{calculation.gstAmount.toFixed(2)}</strong></p>
            {invoiceType === "GST" ? <><p>CGST: <strong>{calculation.cgstAmount.toFixed(2)}</strong></p><p>SGST: <strong>{calculation.sgstAmount.toFixed(2)}</strong></p><p>IGST: <strong>{calculation.igstAmount.toFixed(2)}</strong></p><p>HSN / GST Rate: <strong>{taxPreview?.lines?.[0]?.hsnCode ?? "-"} / {taxPreview?.lines?.[0] ? `${n(taxPreview.lines[0].gstRate)}%` : "-"}</strong></p></> : null}
            <p>Total Amount: <strong>{calculation.grandTotal.toFixed(2)}</strong></p><p>Amount Paid: <strong>{calculation.paid.toFixed(2)}</strong></p><p>Amount Due: <strong>{Math.max(0, calculation.due).toFixed(2)}</strong></p>
          </div>
        </section>

        <div className="flex justify-end gap-2"><button className="onboard-btn-secondary" type="button" onClick={() => router.push("/dashboard/sales")}>Cancel</button><ButtonLoader className="onboard-btn-primary" type="submit" isLoading={createSale.isPending || taxPreviewMutation.isPending} loadingText="Validating & creating...">Create Sale</ButtonLoader></div>
      </form>
    </div>
  );
}

function InlineSelect({ value, onChange, options, placeholder, required }: { value: string; onChange: (value: string) => void; options: SelectOption[]; placeholder: string; required?: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value);
  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);
  return <div ref={rootRef} className="relative">{required ? <input required value={value} readOnly className="sr-only" tabIndex={-1} aria-hidden="true" /> : null}<button type="button" className="flex min-h-11 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open}><span className={value ? "text-slate-900" : "text-slate-400"}>{selected?.label || placeholder}</span><ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} /></button>{open ? <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-60 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">{options.map((option) => <button key={`${option.value}-${option.label}`} type="button" className={`block w-full px-3 py-2 text-left text-sm hover:bg-slate-50 ${option.value === value ? "bg-slate-50 font-medium text-slate-900" : "text-slate-700"}`} onClick={() => { onChange(option.value); setOpen(false); }}>{option.label}</button>)}</div> : null}</div>;
}
