"use client";

import { useEffect, useMemo, useState, useRef, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ErrorState, RetryState } from "@/components/feedback";
import { CardSkeleton } from "@/components/ui/loading";
import { getErrorMessage } from "@/utils/error";
import { VendorLedgerDto, VendorPaymentDto, VendorPaymentMethod } from "@/modules/vendor/api";
import { useAuthStore } from "@/store/auth.store";
import {
  useCreateVendorAdjustment,
  useCreateVendorPayment,
  useUpdateVendor,
  useVendorDetails,
  useVendorLedger,
  useVendorPayments,
  useVendorPaymentQueueSync,
  useVendorSummary,
  useReverseVendorPayment
} from "@/modules/vendor/hooks";
import { useVendorStore } from "@/modules/vendor/store";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { usePlants } from "@/modules/auth/hooks";
import { useCashiers } from "@/modules/cashier/hooks";

const EMPTY_LEDGER_ROWS: VendorLedgerDto[] = [];
const vendorLedgerEqualGridClass = "grid grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.5fr)_minmax(0,0.7fr)]";
const vendorPaymentEqualGridClass = "grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,0.7fr)]";
const vendorLedgerCellClass = "min-w-0 px-4 py-3";

const emptyToNull = (value?: string) => {
  const normalized = value?.trim();
  return normalized ? normalized : null;
};

type EditFormValues = { name: string; mobile?: string; gstin?: string; address?: string; district?: string; state?: string; notes?: string; status: "ACTIVE" | "INACTIVE" };
type PaymentFormValues = { amount: number; paymentMethod: VendorPaymentMethod; paymentDate: string; notes?: string; plantId?: string; cashierId?: string; purpose?: "AUTO" | "ADVANCE" };
type AdjustmentFormValues = { direction: "DEBIT" | "CREDIT"; amount: number; adjustmentDate: string; notes?: string };

export default function VendorAccountPage() {
  useVendorPaymentQueueSync();
  const params = useParams<{ id: string }>();
  const vendorId = params?.id;

  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [entryType, setEntryType] = useState<"ALL" | "PAYMENT" | "ADJUSTMENT">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const details = useVendorDetails(vendorId);
  const summary = useVendorSummary(vendorId);
  const ledger = useVendorLedger(vendorId, {
    page,
    pageSize,
    entryType: entryType === "ALL" ? undefined : entryType,
    dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
    dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined
  });
  const payments = useVendorPayments(vendorId);
  const currentUser = useAuthStore((s) => s.user);

  const updateVendor = useUpdateVendor();
  const createPayment = useCreateVendorPayment();
  const createAdjustment = useCreateVendorAdjustment();
  const enqueuePayment = useVendorStore((s) => s.enqueuePayment);
  const ledgerByVendor = useVendorStore((s) => s.ledgerByVendor);
  const setVendorLedgerCache = useVendorStore((s) => s.setVendorLedgerCache);
  const cachedLedgerRows = useMemo(() => (vendorId ? ledgerByVendor[vendorId] ?? EMPTY_LEDGER_ROWS : EMPTY_LEDGER_ROWS), [ledgerByVendor, vendorId]);

  const [showPayment, setShowPayment] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showAdjustment, setShowAdjustment] = useState(false);
  const [showOpeningBalanceDetails, setShowOpeningBalanceDetails] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [expandedPurchaseRows, setExpandedPurchaseRows] = useState<Record<string, boolean>>({});

  const [confirmReversePayment, setConfirmReversePayment] = useState<VendorPaymentDto | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const [reversalError, setReversalError] = useState<string | null>(null);

  const reversePayment = useReverseVendorPayment();

  const submitReversal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmReversePayment) return;
    setReversalError(null);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await reversePayment.mutateAsync({
        id: confirmReversePayment.id,
        reason: reversalReason.trim()
      });
      setConfirmReversePayment(null);
      setReversalReason("");
      setSuccessMessage("Vendor payment reversed successfully.");
    } catch (error) {
      setReversalError(getErrorMessage(error, "Unable to reverse payment."));
    }
  };

  const activePlantId = useAuthStore((s) => s.activePlantId);
  const { data: plants } = usePlants();
  const paymentForm = useForm<PaymentFormValues>({ defaultValues: { amount: 0, paymentMethod: "CASH", paymentDate: new Date().toISOString().slice(0, 10), plantId: activePlantId || "", cashierId: "" } });
  
  useEffect(() => {
    if (activePlantId) {
      paymentForm.setValue("plantId", activePlantId);
    }
  }, [activePlantId, paymentForm]);

  const selectedPlantId = paymentForm.watch("plantId");
  const selectedCashierId = paymentForm.watch("cashierId");
  const selectedPaymentMethod = paymentForm.watch("paymentMethod");
  const { data: cashiers, isLoading: cashiersLoading } = useCashiers(selectedPlantId ? { plantId: selectedPlantId } : undefined);
  const adjustmentForm = useForm<AdjustmentFormValues>({ defaultValues: { direction: "DEBIT", amount: 0, adjustmentDate: new Date().toISOString().slice(0, 10) } });
  const editForm = useForm<EditFormValues>({ defaultValues: { name: "", status: "ACTIVE" } });

  useEffect(() => {
    if (!details.data) return;
    editForm.reset({
      name: details.data.name,
      mobile: details.data.mobile ?? undefined,
      gstin: details.data.gstin ?? undefined,
      address: details.data.address ?? undefined,
      district: details.data.district ?? undefined,
      state: details.data.state ?? undefined,
      notes: details.data.notes ?? undefined,
      status: details.data.status
    });
  }, [details.data, editForm]);

  useEffect(() => {
    if (!vendorId || !ledger.data?.rows) return;
    setVendorLedgerCache(vendorId, ledger.data.rows);
  }, [vendorId, ledger.data?.rows, setVendorLedgerCache]);

  const ledgerRows = ledger.data?.rows ?? (ledger.error ? cachedLedgerRows : []);
  const isCachedLedgerFallback = Boolean(ledger.error && cachedLedgerRows.length);
  const purchaseRows = useMemo(() => {
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).getTime() : null;
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999Z`).getTime() : null;
    return ledgerRows.filter((row) => {
      if (row.entryType !== "PURCHASE") return false;
      const at = new Date(row.purchaseMeta?.purchaseDate ?? row.paymentDate ?? row.createdAt).getTime();
      if (from !== null && at < from) return false;
      if (to !== null && at > to) return false;
      return true;
    });
  }, [dateFrom, dateTo, ledgerRows]);
  const paymentRows = useMemo(() => {
    const rows = payments.data ?? [];
    if (!dateFrom && !dateTo) return rows;
    const from = dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).getTime() : null;
    const to = dateTo ? new Date(`${dateTo}T23:59:59.999Z`).getTime() : null;
    return rows.filter((row) => {
      const at = new Date(row.paymentDate ?? row.createdAt).getTime();
      if (from !== null && at < from) return false;
      if (to !== null && at > to) return false;
      return true;
    });
  }, [dateFrom, dateTo, payments.data]);
  const openingBalance = details.data?.openingBalance ?? null;
  const openingBalanceAmount = openingBalance ? Number(openingBalance.amount ?? 0) : 0;
  const openingBalanceLabel = openingBalance?.balanceType === "ADVANCE" ? "Advance" : "Due";
  const openingBalanceDate = openingBalance?.asOfDate ?? details.data?.createdAt ?? null;

  const totalPurchases = Number(summary.data?.totalPurchase ?? 0);
  const totalPaid = Number(summary.data?.totalPaid ?? 0);
  const currentBalance = Number(summary.data?.currentOutstanding ?? 0);
  const canGoPrev = page > 1;
  const canGoNext = Boolean(ledger.data && page * pageSize < ledger.data.total);
  const togglePurchaseRow = (rowId: string) => {
    setExpandedPurchaseRows((current) => ({ ...current, [rowId]: !current[rowId] }));
  };

  const submitPayment = paymentForm.handleSubmit(async (values) => {
    if (!vendorId) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    const payload = {
      vendorId,
      amount: Number(values.amount),
      paymentMethod: values.paymentMethod,
      paymentDate: new Date(`${values.paymentDate}T00:00:00.000Z`).toISOString(),
      notes: values.notes,
      plantId: emptyToNull(values.plantId) || undefined,
      cashierId: emptyToNull(values.cashierId) || undefined,
      purpose: values.purpose || "AUTO"
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueuePayment({
        ...payload,
        queuedByUserId: currentUser?.id,
        queuedByUserName: currentUser?.fullName
      });
      paymentForm.reset({ amount: 0, paymentMethod: "CASH", paymentDate: new Date().toISOString().slice(0, 10), notes: "", plantId: activePlantId || "", cashierId: "" });
      setShowPayment(false);
      setSuccessMessage("Offline detected. Payment queued and will auto-sync.");
      return;
    }
    try {
      await createPayment.mutateAsync(payload);
      paymentForm.reset({ amount: 0, paymentMethod: "CASH", paymentDate: new Date().toISOString().slice(0, 10), notes: "", plantId: activePlantId || "", cashierId: "" });
      setShowPayment(false);
      setSuccessMessage("Payment recorded successfully.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to record payment."));
    }
  });

  const submitAdjustment = adjustmentForm.handleSubmit(async (values) => {
    if (!vendorId) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await createAdjustment.mutateAsync({
        vendorId,
        direction: values.direction,
        amount: Number(values.amount),
        adjustmentDate: new Date(`${values.adjustmentDate}T00:00:00.000Z`).toISOString(),
        notes: values.notes
      });
      adjustmentForm.reset({ direction: "DEBIT", amount: 0, adjustmentDate: new Date().toISOString().slice(0, 10), notes: "" });
      setShowAdjustment(false);
      setSuccessMessage("Adjustment recorded successfully.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to create adjustment."));
    }
  });

  const submitEdit = editForm.handleSubmit(async (values) => {
    if (!vendorId) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await updateVendor.mutateAsync({
        id: vendorId,
        payload: {
          name: values.name.trim(),
          mobile: emptyToNull(values.mobile),
          gstin: emptyToNull(values.gstin)?.toUpperCase() ?? null,
          address: emptyToNull(values.address),
          district: emptyToNull(values.district),
          state: emptyToNull(values.state),
          notes: emptyToNull(values.notes),
          status: values.status
        }
      });
      setShowEdit(false);
      setSuccessMessage("Vendor updated successfully.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to update vendor."));
    }
  });

  if (!vendorId || details.isLoading || summary.isLoading || ledger.isLoading) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/vendors" label="Back to Vendors" />
        <CardSkeleton />
        <CardSkeleton />
        <div className="grid gap-4 lg:grid-cols-2"><CardSkeleton /><CardSkeleton /></div>
      </div>
    );
  }
  if (details.error || !details.data) return <div className="space-y-4"><PageBackLink href="/dashboard/vendors" label="Back to Vendors" /><RetryState message="Unable to load vendor account." onRetry={() => void details.refetch()} /></div>;

  return (
    <div className="space-y-4 pb-20 md:pb-4">
      <div>
        <PageBackLink href="/dashboard/vendors" label="Back to Vendors" />
      </div>

      {errorMessage ? <ErrorState message={errorMessage} /> : null}
      {successMessage ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{successMessage}</p> : null}
      {isCachedLedgerFallback ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Showing cached ledger entries due to API failure/offline mode.</p> : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-semibold text-slate-900">{details.data.name}</h1>
              <span className={details.data.status === "ACTIVE" ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700" : "rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"}>{details.data.status}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{details.data.mobile ?? "-"} | {details.data.gstin ?? "-"}</p>
            <p className="text-sm text-slate-600">{details.data.address ?? "-"}</p>
            <p className="text-xs text-slate-500">Vendor Code: {details.data.id.slice(0, 8).toUpperCase()}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="onboard-btn-secondary" onClick={() => window.print()} type="button">Print / Export</button>
            <button className="onboard-btn-secondary" onClick={() => setShowEdit(true)} type="button">Edit Vendor</button>
            <button className="onboard-btn-secondary" onClick={() => setShowAdjustment(true)} type="button">Add Adjustment</button>
            <button className="onboard-btn-primary" onClick={() => setShowPayment(true)} type="button">Record Payment</button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <AccountCard label="Total Purchases" tone="debit" value={formatCurrency(totalPurchases)} />
          <AccountCard label="Paid to Vendor" tone="credit" value={formatCurrency(totalPaid)} />
          <AccountCard label="Due" tone={currentBalance > 0 ? "debit" : "neutral"} value={formatCurrency(currentBalance)} />
          <AccountCard label="Advance Available" tone="credit" value={formatCurrency(Number(summary.data?.availableAdvance ?? 0))} />
        </div>

        {openingBalance ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Opening Balance</p>
                <p className="text-sm font-medium text-amber-900">
                  Opening Balance: {formatCurrency(openingBalanceAmount)} {openingBalanceLabel}
                </p>
                <p className="text-xs text-amber-700">As of {formatDisplayDate(openingBalanceDate)}</p>
              </div>
              <button
                className="inline-flex items-center justify-center rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                onClick={() => setShowOpeningBalanceDetails((value) => !value)}
                type="button"
              >
                View details
              </button>
            </div>
            {showOpeningBalanceDetails ? (
              <div className="mt-3 rounded-xl border border-amber-200 bg-white/80 px-3 py-2 text-xs text-slate-700">
                <p>This is the vendor&apos;s starting position before BrickOps transactions.</p>
                <p className="mt-1">
                  It does not create a payment, cashier movement, or purchase entry.
                </p>
                {openingBalance.remarks ? <p className="mt-1 text-slate-600">Remarks: {openingBalance.remarks}</p> : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-2 md:grid-cols-4">
          <select value={entryType} onChange={(e) => { setEntryType(e.target.value as "ALL" | "PAYMENT" | "ADJUSTMENT"); setPage(1); }}>
            <option value="ALL">All Types</option>
            <option value="PAYMENT">Payment</option>
            <option value="ADJUSTMENT">Adjustment</option>
          </select>
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
          <button className="onboard-btn-secondary" onClick={() => { setEntryType("ALL"); setDateFrom(""); setDateTo(""); setPage(1); }} type="button">Clear Filters</button>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 p-4">
            <h3 className="text-lg font-semibold text-slate-900">Purchases</h3>
            <p className="text-sm text-slate-600">Purchase totals with settlement breakdown</p>
          </div>
          <div className="hidden md:block">
            <div className={`${vendorLedgerEqualGridClass} border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700`}>
              <span className={`${vendorLedgerCellClass} text-left`}>Date</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Bill / Invoice</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Material</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Qty</span>
              <span className={`${vendorLedgerCellClass} text-right`}>Total</span>
              <span className={`${vendorLedgerCellClass} text-right`}>Paid</span>
              <span className={`${vendorLedgerCellClass} text-right`}>Due</span>
              <span className={`${vendorLedgerCellClass} text-left`}>How Paid</span>
              <span className={`${vendorLedgerCellClass} text-center`}>Action</span>
            </div>
            {purchaseRows.length === 0 ? <p className="p-4 text-sm text-slate-500">No purchase entries found.</p> : null}
            {purchaseRows.map((row) => (
              <div key={row.id} className="border-b border-slate-100">
                <div className={`${vendorLedgerEqualGridClass} items-center text-sm text-slate-800`}>
                  <span className={`${vendorLedgerCellClass} text-left`}>{formatLedgerDate(row)}</span>
                  <span className={`${vendorLedgerCellClass} break-all text-left`}>{formatPurchaseInvoice(row)}</span>
                  <span className={`${vendorLedgerCellClass} text-left`}>{formatPurchaseMaterial(row)}</span>
                  <span className={`${vendorLedgerCellClass} text-left`}>{formatPurchaseQuantity(row)}</span>
                  <span className={`${vendorLedgerCellClass} text-right font-semibold text-slate-900`}>{formatCurrency(Number(row.debit))}</span>
                  <span className={`${vendorLedgerCellClass} text-right font-semibold text-emerald-600`}>{formatCurrency(getPurchasePaidAmount(row))}</span>
                  <span className={`${vendorLedgerCellClass} text-right font-semibold ${getPurchaseDueAmount(row) > 0 ? "text-rose-600" : "text-emerald-600"}`}>{formatCurrency(getPurchaseDueAmount(row))}</span>
                  <span className={`${vendorLedgerCellClass} text-left text-slate-700`}>{formatHowPaid(row)}</span>
                  <div className={`${vendorLedgerCellClass} flex justify-center`}>
                    <button
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                      onClick={() => togglePurchaseRow(row.id)}
                      type="button"
                    >
                      {expandedPurchaseRows[row.id] ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      <span>{expandedPurchaseRows[row.id] ? "Hide Details" : "View Details"}</span>
                    </button>
                  </div>
                </div>
                {expandedPurchaseRows[row.id] ? (
                  <div className="px-4 pb-4">
                    <PurchaseDetailsPanel row={row} />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="space-y-3 p-3.5 md:hidden">
            {purchaseRows.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">No purchase entries found.</p> : null}
            {purchaseRows.map((row) => (
              <article
                key={row.id}
                className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pl-6 shadow-sm hover:shadow-md transition space-y-3"
              >
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-rose-600" />
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{formatLedgerDate(row)}</span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      PURCHASE
                    </span>
                  </div>
                  <span className="text-sm font-bold font-mono text-slate-900 bg-slate-50/80 px-2.5 py-0.5 rounded-lg border border-slate-100">
                    {formatCurrency(Number(row.debit))}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Bill / Invoice</span>
                    <span className="font-semibold text-slate-800 break-all">{formatPurchaseInvoice(row)}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Material</span>
                    <span className="font-semibold text-slate-800">{formatPurchaseMaterial(row)}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Paid</span>
                    <span className="font-semibold text-emerald-700">{formatCurrency(getPurchasePaidAmount(row))}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Due</span>
                    <span className={`font-semibold ${getPurchaseDueAmount(row) > 0 ? "text-rose-600" : "text-emerald-700"}`}>{formatCurrency(getPurchaseDueAmount(row))}</span>
                  </div>
                </div>

                <div className="space-y-1 text-xs pt-1">
                  <div>
                    <span className="text-slate-400 text-[11px] font-medium">Quantity: </span>
                    <span className="font-bold text-slate-700">{formatPurchaseQuantity(row)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px] font-medium">How Paid: </span>
                    <span className="font-bold text-slate-700">{formatHowPaid(row)}</span>
                  </div>
                </div>

                <button
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm transition"
                  onClick={() => togglePurchaseRow(row.id)}
                  type="button"
                >
                  {expandedPurchaseRows[row.id] ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  <span>{expandedPurchaseRows[row.id] ? "Hide Details" : "View Details"}</span>
                </button>
                {expandedPurchaseRows[row.id] ? <div className="pt-2 border-t border-slate-100"><PurchaseDetailsPanel row={row} /></div> : null}
              </article>
            ))}
          </div>
          <div className="flex items-center justify-between bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900"><span>Total Purchases</span><span className="text-rose-600">{formatCurrency(totalPurchases)}</span></div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 p-4">
            <h3 className="text-lg font-semibold text-slate-900">Payments</h3>
            <p className="text-sm text-slate-600">Real payments made after BrickOps started</p>
          </div>
          <div className="hidden md:block">
            <div className={`${vendorPaymentEqualGridClass} border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700`}>
              <span className={`${vendorLedgerCellClass} text-left`}>Date</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Type</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Mode</span>
              <span className={`${vendorLedgerCellClass} text-right`}>Amount</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Cashier</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Recorded By</span>
              <span className={`${vendorLedgerCellClass} text-left`}>Remarks</span>
              <span className={`${vendorLedgerCellClass} text-center`}>Action</span>
            </div>
            {paymentRows.length === 0 ? <p className="p-4 text-sm text-slate-500">No payments recorded yet.</p> : null}
            {paymentRows.map((row) => (
              <div key={row.id} className={`${vendorPaymentEqualGridClass} border-b border-slate-100 text-sm items-center hover:bg-slate-50/70 transition`}>
                <span className={`${vendorLedgerCellClass} text-left`}>{formatPaymentDate(row)}</span>
                <span className={`${vendorLedgerCellClass} text-left`}>
                  <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${row.purpose === "ADVANCE" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                    {formatPaymentType(row)}
                  </span>
                </span>
                <span className={`${vendorLedgerCellClass} text-left`}>{row.paymentMethod ?? "-"}</span>
                <span className={`${vendorLedgerCellClass} text-right font-semibold text-emerald-600`}>{formatCurrency(Number(row.amount))}</span>
                <span className={`${vendorLedgerCellClass} text-left`}>{row.cashier?.user?.fullName ?? "Not Assigned"}</span>
                <span className={`${vendorLedgerCellClass} text-left`}>{formatRecordedBy(row.paidByUser ?? null)}</span>
                <span className={`${vendorLedgerCellClass} text-left`}>{row.notes ?? "-"}</span>
                <div className={`${vendorLedgerCellClass} flex justify-center`}>
                  <button
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                    onClick={() => {
                      setReversalError(null);
                      setConfirmReversePayment(row);
                    }}
                    type="button"
                  >
                    Reverse
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-3 p-3.5 md:hidden">
            {paymentRows.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">No payments recorded yet.</p> : null}
            {paymentRows.map((row) => (
              <article
                key={row.id}
                className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 pl-6 shadow-sm hover:shadow-md transition space-y-3"
              >
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${row.purpose === "ADVANCE" ? "bg-amber-500" : "bg-emerald-600"}`} />
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {formatDisplayDate(row.paymentDate ?? row.createdAt)}
                    </span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${row.purpose === "ADVANCE" ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}`}>
                      {formatPaymentType(row)}
                    </span>
                  </div>
                  <span className="text-sm font-bold font-mono text-emerald-700 bg-emerald-50/80 px-2.5 py-0.5 rounded-lg border border-emerald-100">
                    {formatCurrency(Number(row.amount))}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Type</span>
                    <span className="font-semibold text-slate-800">{formatPaymentType(row)}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Mode</span>
                    <span className="font-semibold text-slate-800">{row.paymentMethod ?? "-"}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Amount</span>
                    <span className="font-semibold text-emerald-700">{formatCurrency(Number(row.amount))}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    <span className="text-[11px] text-slate-400 block font-medium">Cashier</span>
                    <span className="font-semibold text-slate-800 truncate block">{row.cashier?.user?.fullName ?? "Not Assigned"}</span>
                  </div>
                </div>

                <div className="text-xs space-y-1">
                  <p className="text-[11px] text-slate-400 font-medium">Recorded By: <span className="text-slate-700 font-semibold">{formatRecordedBy(row.paidByUser ?? null)}</span></p>
                  {row.notes ? (
                    <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100 italic">
                      {row.notes}
                    </p>
                  ) : null}
                </div>

                <button
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50"
                  onClick={() => {
                    setReversalError(null);
                    setConfirmReversePayment(row);
                  }}
                  type="button"
                >
                  Reverse Payment
                </button>
              </article>
            ))}
          </div>
          <div className="flex items-center justify-between bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900"><span>Paid to Vendor</span><span className="text-emerald-600">{formatCurrency(totalPaid)}</span></div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} type="button">Previous</button>
        <span className="text-sm text-slate-600">Page {ledger.data?.page ?? page}</span>
        <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoNext} onClick={() => setPage((p) => p + 1)} type="button">Next</button>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 p-3 backdrop-blur md:hidden">
        <div className="flex gap-2">
          <button className="onboard-btn-secondary flex-1" onClick={() => setShowAdjustment(true)} type="button">Add Adjustment</button>
          <button className="onboard-btn-primary flex-1" onClick={() => setShowPayment(true)} type="button">Record Payment</button>
        </div>
      </div>

      <Modal isOpen={showPayment} title="Record Payment" onClose={() => setShowPayment(false)}>
        <form className="space-y-3" onSubmit={submitPayment}>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Amount (₹)</label>
            <input type="number" step="0.01" placeholder="Enter amount" {...paymentForm.register("amount", { valueAsNumber: true, min: 0.01, required: true })} />
          </div>
          
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">Payment For</label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${paymentForm.watch("purpose") !== "ADVANCE" ? "border-amber-500 bg-amber-50/60 text-amber-900" : "border-slate-200 bg-white text-slate-700"}`}>
                <input
                  type="radio"
                  name="paymentPurpose"
                  value="AUTO"
                  checked={paymentForm.watch("purpose") !== "ADVANCE"}
                  onChange={() => paymentForm.setValue("purpose", "AUTO")}
                />
                <span>Auto</span>
              </label>
              <label className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${paymentForm.watch("purpose") === "ADVANCE" ? "border-amber-500 bg-amber-50/60 text-amber-900" : "border-slate-200 bg-white text-slate-700"}`}>
                <input
                  type="radio"
                  name="paymentPurpose"
                  value="ADVANCE"
                  checked={paymentForm.watch("purpose") === "ADVANCE"}
                  onChange={() => paymentForm.setValue("purpose", "ADVANCE")}
                />
                <span>Keep as Advance</span>
              </label>
            </div>

            {/* Live Breakdown Preview */}
            {(() => {
              const amt = Number(paymentForm.watch("amount") ?? 0);
              const purp = paymentForm.watch("purpose") || "AUTO";
              if (!amt || amt <= 0) return null;

              if (purp === "ADVANCE") {
                return (
                  <p className="text-xs text-amber-800 bg-amber-100/60 p-2 rounded-lg border border-amber-200 font-medium">
                    Entire payment of <strong>{formatCurrency(amt)}</strong> will be added as Vendor Advance. Outstanding payable remains unchanged.
                  </p>
                );
              }

              const outstanding = currentBalance > 0 ? currentBalance : 0;
              const applied = Math.min(amt, outstanding);
              const advance = Math.max(0, amt - outstanding);

              if (outstanding > 0) {
                if (advance > 0) {
                  return (
                    <p className="text-xs text-emerald-800 bg-emerald-50 p-2 rounded-lg border border-emerald-200 font-medium">
                      <strong>{formatCurrency(applied)}</strong> clears outstanding payable, and <strong>{formatCurrency(advance)}</strong> will be added as Vendor Advance.
                    </p>
                  );
                }
                return (
                  <p className="text-xs text-emerald-800 bg-emerald-50 p-2 rounded-lg border border-emerald-200 font-medium">
                    <strong>{formatCurrency(amt)}</strong> clears part of outstanding payable (Remaining due: {formatCurrency(outstanding - amt)}).
                  </p>
                );
              }

              return (
                <p className="text-xs text-amber-800 bg-amber-100/60 p-2 rounded-lg border border-amber-200 font-medium">
                  <strong>{formatCurrency(amt)}</strong> will be added as Vendor Advance (Outstanding is ₹0).
                </p>
              );
            })()}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Method</label>
            <input type="hidden" {...paymentForm.register("paymentMethod", { required: true })} />
            <InlineSelect
              value={selectedPaymentMethod || "CASH"}
              onChange={(val) => paymentForm.setValue("paymentMethod", val as any)}
              options={[
                { value: "CASH", label: "Cash" },
                { value: "UPI", label: "UPI" },
                { value: "BANK_TRANSFER", label: "Bank Transfer" },
                { value: "CHEQUE", label: "Cheque" }
              ]}
              placeholder="Select Payment Method"
            />
          </div>
          
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Plant (Optional)</label>
            <input type="hidden" {...paymentForm.register("plantId")} />
            <InlineSelect
              value={selectedPlantId || ""}
              onChange={(val) => {
                paymentForm.setValue("plantId", val);
                paymentForm.setValue("cashierId", "");
              }}
              options={plants?.map((p) => ({ value: p.id, label: p.name })) || []}
              placeholder="Select Plant (Optional)"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Cashier (Optional)</label>
            <input type="hidden" {...paymentForm.register("cashierId")} />
            <InlineSelect
              disabled={!selectedPlantId}
              value={selectedCashierId || ""}
              onChange={(val) => paymentForm.setValue("cashierId", val)}
              options={cashiers?.map((c) => ({ value: c.id, label: `${c.user?.fullName} — Cashier — ${c.plant?.name}` })) || []}
              placeholder={
                !selectedPlantId
                  ? "Select Plant First to View Cashiers"
                  : cashiersLoading
                  ? "Loading Cashiers..."
                  : cashiers?.length === 0
                  ? "No eligible cashier found for this plant. Add or activate a cashier first."
                  : "Select Cashier (Optional)"
              }
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Date</label>
            <input type="date" {...paymentForm.register("paymentDate", { required: true })} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks</label>
            <textarea placeholder="Remarks" {...paymentForm.register("notes")} />
          </div>
          <button className="onboard-btn-primary w-full" disabled={createPayment.isPending} type="submit">{createPayment.isPending ? "Saving..." : "Save Payment"}</button>
        </form>
      </Modal>

      <Modal isOpen={showAdjustment} title="Add Adjustment" onClose={() => setShowAdjustment(false)}>
        <form className="space-y-2" onSubmit={submitAdjustment}>
          <select {...adjustmentForm.register("direction", { required: true })}>
            <option value="DEBIT">Debit (Increase Outstanding)</option>
            <option value="CREDIT">Credit (Reduce Outstanding)</option>
          </select>
          <input type="number" step="0.01" placeholder="Amount" {...adjustmentForm.register("amount", { valueAsNumber: true, min: 0.01, required: true })} />
          <input type="date" {...adjustmentForm.register("adjustmentDate", { required: true })} />
          <textarea placeholder="Reason / Notes" {...adjustmentForm.register("notes")} />
          <button className="onboard-btn-primary w-full" disabled={createAdjustment.isPending} type="submit">{createAdjustment.isPending ? "Saving..." : "Save Adjustment"}</button>
        </form>
      </Modal>

      <Modal isOpen={showEdit} title="Edit Vendor" onClose={() => setShowEdit(false)}>
        <form className="grid gap-2 md:grid-cols-2" onSubmit={submitEdit}>
          <input placeholder="Vendor name" {...editForm.register("name", { required: "Vendor name is required", minLength: { value: 2, message: "Minimum 2 characters required" } })} />
          <input placeholder="Mobile" {...editForm.register("mobile", { pattern: { value: /^[6-9]\d{9}$/, message: "Enter a valid 10-digit mobile" } })} />
          <input placeholder="GSTIN" {...editForm.register("gstin", { pattern: { value: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/, message: "Enter a valid GSTIN" } })} />
          <input placeholder="Address" {...editForm.register("address")} />
          <input placeholder="District" {...editForm.register("district")} />
          <input placeholder="State" {...editForm.register("state")} />
          <select {...editForm.register("status")}><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select>
          <textarea className="md:col-span-2" placeholder="Notes" {...editForm.register("notes")} />
          <p className="md:col-span-2 text-xs text-rose-600">{editForm.formState.errors.name?.message || editForm.formState.errors.mobile?.message || editForm.formState.errors.gstin?.message || ""}</p>
          <button className="onboard-btn-primary md:col-span-2" disabled={updateVendor.isPending} type="submit">{updateVendor.isPending ? "Saving..." : "Save Changes"}</button>
        </form>
      </Modal>

      <Modal isOpen={Boolean(confirmReversePayment)} title="Reverse Payment" onClose={() => setConfirmReversePayment(null)}>
        {confirmReversePayment ? (
          <form className="space-y-4" onSubmit={submitReversal}>
            {reversalError ? <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{reversalError}</p> : null}
            
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h4 className="text-sm font-semibold text-slate-900 mb-3">Payment Details</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <CompactDetailRow label="Payment No." value={confirmReversePayment.id.slice(0, 8).toUpperCase()} />
                <CompactDetailRow label="Date" value={formatDisplayDate(confirmReversePayment.paymentDate ?? confirmReversePayment.createdAt)} />
                <CompactDetailRow label="Amount" value={formatCurrency(Number(confirmReversePayment.amount))} valueClassName="font-semibold text-emerald-600" />
                <CompactDetailRow label="Payment Mode" value={confirmReversePayment.paymentMethod ?? "-"} />
                <div className="sm:col-span-2">
                  <CompactDetailRow label="Cashier" value={confirmReversePayment.cashier?.user?.fullName ?? "Not Assigned"} />
                </div>
                <div className="sm:col-span-2">
                  <CompactDetailRow label="Recorded By" value={formatRecordedBy(confirmReversePayment.paidByUser)} />
                </div>
                <div className="sm:col-span-2">
                  <CompactDetailRow label="Remarks" value={confirmReversePayment.notes ?? "-"} />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex gap-3 text-amber-800">
              <span className="text-xl">⚠️</span>
              <p className="text-sm leading-relaxed">
                <strong>Warning:</strong> Reversing this payment will update the vendor balance and restore related purchase dues. This action is recorded in the audit history and cannot be undone.
              </p>
            </div>

            <div className="space-y-1">
              <label htmlFor="reversal-reason" className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Reason for Reversal <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="reversal-reason"
                className="w-full min-h-[80px] rounded-xl border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:ring-indigo-500"
                placeholder="Describe the reason for reversing this payment..."
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                required
                disabled={reversePayment.isPending}
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                className="onboard-btn-secondary flex-1"
                onClick={() => setConfirmReversePayment(null)}
                disabled={reversePayment.isPending}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="onboard-btn-primary bg-rose-600 border-rose-600 hover:bg-rose-700 text-white flex-1 flex items-center justify-center gap-2"
                disabled={reversePayment.isPending || !reversalReason.trim()}
              >
                {reversePayment.isPending ? (
                  <span>Reversing...</span>
                ) : (
                  "Confirm Reversal"
                )}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      {ledger.error && !isCachedLedgerFallback ? <ErrorState message={getErrorMessage(ledger.error, "Unable to load ledger entries.")} /> : null}
    </div>
  );
}

function PurchaseDetailsPanel({ row }: { row: VendorLedgerDto }) {
  const totalPaid = getPurchasePaidAmount(row);
  const dueAmount = getPurchaseDueAmount(row);
  const detailItems = [
    { label: "Description", value: row.notes ?? row.purchaseMeta?.notes ?? "Purchase" },
    { label: "Total", value: formatCurrency(Number(row.debit)) },
    { label: "Paid", value: formatCurrency(totalPaid) },
    { label: "Due", value: formatCurrency(dueAmount) },
    { label: "How Paid", value: formatHowPaid(row) },
    {
      label: "Unit / Rate",
      value:
        row.purchaseMeta?.rate !== undefined && row.purchaseMeta?.rate !== null
          ? `${formatNumber(row.purchaseMeta.rate)}${row.purchaseMeta?.unitLabel ? ` / ${row.purchaseMeta.unitLabel}` : ""}`
          : null
    },
    { label: "Remarks / Notes", value: row.purchaseMeta?.notes ?? row.notes ?? null },
    { label: "Payment Mode", value: row.purchaseMeta?.paymentMethod ?? null },
    { label: "Payment Status", value: formatPurchaseStatus(row) },
    { label: "Reference Type", value: row.referenceType ?? row.entryType ?? null }
  ].filter((item) => item.value && String(item.value).trim().length > 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      {detailItems.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {detailItems.map((item) => (
            <div key={item.label} className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{item.label}</p>
              <p className="break-words text-sm text-slate-800">{item.value}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No additional details available.</p>
      )}
    </div>
  );
}

function CompactDetailRow({ label, value, valueClassName = "text-slate-900" }: { label: string; value: string; valueClassName?: string }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <span className={`min-w-0 break-words text-right text-sm ${valueClassName}`}>{value}</span>
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString();
}

function formatPurchaseInvoice(row: VendorLedgerDto) {
  return row.purchaseMeta?.invoiceNumber?.trim() || row.referenceId?.slice(0, 8).toUpperCase() || row.id.slice(0, 8).toUpperCase();
}

function formatPurchaseMaterial(row: VendorLedgerDto) {
  if (row.referenceType === "ADJUSTMENT" && Number(row.debit) > 0) return "Adjustment";
  return row.purchaseMeta?.materialName?.trim() || "Purchase";
}

function formatPurchaseQuantity(row: VendorLedgerDto) {
  if (row.purchaseMeta?.quantity === undefined || row.purchaseMeta?.quantity === null) return "-";
  const quantity = formatNumber(row.purchaseMeta.quantity);
  return row.purchaseMeta?.unitLabel ? `${quantity} ${row.purchaseMeta.unitLabel}` : quantity;
}

function formatPurchaseStatus(row: VendorLedgerDto) {
  return row.purchaseMeta?.paymentStatus ?? (Number(row.purchaseMeta?.dueAmount ?? row.debit) <= 0 ? "PAID" : "PARTIAL");
}

function getPurchasePaidAmount(row: VendorLedgerDto) {
  const advance = Number(row.purchaseMeta?.advanceApplied ?? 0);
  const paidNow = Number(row.purchaseMeta?.paidAmount ?? 0);
  return advance + paidNow;
}

function getPurchaseDueAmount(row: VendorLedgerDto) {
  if (row.purchaseMeta?.dueAmount !== undefined && row.purchaseMeta?.dueAmount !== null) return Number(row.purchaseMeta.dueAmount);
  return Math.max(Number(row.debit ?? 0) - getPurchasePaidAmount(row), 0);
}

function formatHowPaid(row: VendorLedgerDto) {
  const parts: string[] = [];
  const advance = Number(row.purchaseMeta?.advanceApplied ?? 0);
  const paidNow = Number(row.purchaseMeta?.paidAmount ?? 0);

  if (advance > 0) parts.push(`Advance ${formatCurrency(advance)}`);
  if (paidNow > 0) parts.push(`${formatPurchasePaymentLabel(row)} ${formatCurrency(paidNow)}`);

  return parts.length > 0 ? parts.join(" + ") : "-";
}

function formatPurchasePaymentLabel(row: VendorLedgerDto) {
  const method = row.purchaseMeta?.paymentMethod;
  if (!method) return "Payment";
  if (method === "BANK_TRANSFER") return "Bank";
  return method;
}

function formatLedgerDate(row: VendorLedgerDto) {
  const value = row.paymentDate ?? row.purchaseMeta?.purchaseDate ?? row.createdAt;
  return formatDate(value);
}

function formatPaymentDate(row: VendorPaymentDto) {
  return formatDisplayDate(row.paymentDate ?? row.createdAt);
}

function formatPaymentType(row: VendorPaymentDto) {
  return row.purpose === "ADVANCE" ? "Advance Payment" : "Payment";
}

function formatDisplayDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatRecordedBy(user?: { id: string; fullName: string; role?: string | { name: string } | null } | null) {
  if (!user?.fullName) return "-";
  const role = typeof user.role === "string" ? user.role : user.role?.name;
  return role ? `${user.fullName} (${role})` : user.fullName;
}

function formatNumber(value: string | number) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value);
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(numeric);
}

function Modal({ isOpen, title, onClose, children }: { isOpen: boolean; title: string; onClose: () => void; children: ReactNode }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4" role="dialog">
      <section className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm" onClick={onClose} type="button">Close</button>
        </div>
        {children}
      </section>
    </div>
  );
}

function AccountCard({ label, value, tone }: { label: string; value: string; tone: "debit" | "credit" | "neutral" }) {
  const cls = tone === "debit" ? "text-rose-600" : tone === "credit" ? "text-emerald-600" : "text-slate-900";
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${cls}`}>{value}</p>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function InlineSelect({
  value,
  onChange,
  options,
  placeholder,
  disabled
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        className="flex min-h-11 w-full items-center justify-between rounded-2xl border border-slate-300 bg-white px-4 py-3 text-left text-sm disabled:bg-slate-50 disabled:opacity-60 text-slate-900"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={value ? "text-slate-900" : "text-slate-400"}>
          {selected?.label || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && !disabled ? (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-60 overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {options.map((option) => (
            <button
              key={`${option.value}-${option.label}`}
              type="button"
              className={`block w-full px-4 py-3 text-left text-sm hover:bg-slate-50 ${option.value === value ? "bg-slate-50 font-medium text-slate-900" : "text-slate-700"}`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
