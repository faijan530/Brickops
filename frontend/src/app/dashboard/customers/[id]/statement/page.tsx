"use client";

import { ReactNode, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { RetryState } from "@/components/feedback";
import { useCreateCustomerAdjustment, useCreateCustomerPayment, useCustomerLedger, useCustomerPaymentQueueSync, useCustomerPayments, useCustomerStatement, useDownloadCustomerStatementPdf, useReverseCustomerPayment } from "@/modules/customer/hooks";
import { useCustomerStore } from "@/modules/customer/store";
import { useCashiers } from "@/modules/cashier/hooks";
import { useAuthStore } from "@/store/auth.store";
import type { CustomerLedgerDto, CustomerPaymentDto } from "@/modules/customer/api";
import { errorMapper } from "@/utils/error";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { ChevronDown, Truck } from "lucide-react";

type ViewMode = "SPLIT" | "TIMELINE";
type QuickRange = "THIS_MONTH" | "LAST_MONTH" | "THIS_FINANCIAL_YEAR" | "CUSTOM";

export default function CustomerStatementPage() {
  useCustomerPaymentQueueSync();
  const { id } = useParams<{ id: string }>();
  const currentUser = useAuthStore((s) => s.user);
  const canAdjust = currentUser?.role?.name === "Owner" || currentUser?.role?.name === "Manager";
  const enqueuePayment = useCustomerStore((s) => s.enqueuePayment);

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [quickRange, setQuickRange] = useState<QuickRange>("CUSTOM");
  const [viewMode, setViewMode] = useState<ViewMode>("SPLIT");
  const [purchasePage, setPurchasePage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);
  const [timelinePage, setTimelinePage] = useState(1);
  const [expandedPurchaseIds, setExpandedPurchaseIds] = useState<Record<string, boolean>>({});
  const [openPayment, setOpenPayment] = useState(false);
  const [openAdjustment, setOpenAdjustment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);
  const [paymentActionMessage, setPaymentActionMessage] = useState<string | null>(null);
  const [confirmReversePayment, setConfirmReversePayment] = useState<CustomerPaymentDto | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const [reversalError, setReversalError] = useState<string | null>(null);
  const [statementExportError, setStatementExportError] = useState<string | null>(null);

  const toggleExpandPurchase = (rowId: string) => {
    setExpandedPurchaseIds((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
  };

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("CASH");
  const [purpose, setPurpose] = useState<"AUTO" | "ADVANCE">("AUTO");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentNotes, setPaymentNotes] = useState("");
  const [cashierId, setCashierId] = useState("");

  const activePlantId = useAuthStore((s) => s.activePlantId);
  const { data: cashiersList } = useCashiers(activePlantId ? { plantId: activePlantId } : undefined);
  const activeCashiers = useMemo(() => {
    return (cashiersList ?? []).filter((c) => c.isActive);
  }, [cashiersList]);

  const [adjustType, setAdjustType] = useState<"DEBIT" | "CREDIT">("DEBIT");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustDate, setAdjustDate] = useState(new Date().toISOString().slice(0, 10));
  const [adjustReason, setAdjustReason] = useState("");

  const dateFilters = useMemo(
    () => ({
      dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
      dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined
    }),
    [dateFrom, dateTo]
  );

  const statement = useCustomerStatement(id, { ...dateFilters, page: timelinePage, pageSize: 20 });
  const purchases = useCustomerLedger(id, { ...dateFilters, entryType: "SALE", page: purchasePage, pageSize: 10 });
  const payments = useCustomerPayments({ customerId: id, ...dateFilters, page: paymentPage, pageSize: 10 });
  const createPayment = useCreateCustomerPayment();
  const createAdjustment = useCreateCustomerAdjustment();
  const reversePayment = useReverseCustomerPayment();
  const downloadPdf = useDownloadCustomerStatementPdf();

  const purchaseRows = purchases.data?.rows ?? [];
  const paymentRows = payments.data?.rows ?? [];
  const timelineRows = statement.data?.ledger.rows ?? [];

  const purchaseTotal = Number(statement.data?.summary?.totalSales ?? 0);
  const paymentTotal = Number(statement.data?.summary?.totalReceived ?? 0);
  const outstanding = Number(statement.data?.summary?.currentOutstanding ?? 0);
  const hasPeriodFilter = Boolean(dateFrom || dateTo);
  const adjustments = outstanding - (purchaseTotal - paymentTotal);

  const refreshAll = async () => {
    await Promise.all([statement.refetch(), purchases.refetch(), payments.refetch()]);
  };

  const setRange = (range: QuickRange) => {
    const now = new Date();
    let from = "";
    let to = "";
    if (range === "THIS_MONTH") {
      from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
    }
    if (range === "LAST_MONTH") {
      from = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 10);
      to = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().slice(0, 10);
    }
    if (range === "THIS_FINANCIAL_YEAR") {
      const fyYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      from = new Date(fyYear, 3, 1).toISOString().slice(0, 10);
      to = new Date(fyYear + 1, 2, 31).toISOString().slice(0, 10);
    }
    setQuickRange(range);
    setDateFrom(from);
    setDateTo(to);
    setPurchasePage(1);
    setPaymentPage(1);
    setTimelinePage(1);
  };

  const handleDownload = async () => {
    if (!id) return;
    setStatementExportError(null);
    try {
      const { blob, fileName } = await downloadPdf.mutateAsync({ customerId: id, params: dateFilters });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    } catch (error) {
      setStatementExportError(errorMapper(error).userMessage || "Unable to download customer statement.");
    }
  };

  const handlePrint = async () => {
    if (!id) return;
    setStatementExportError(null);
    const printWindow = window.open("about:blank", "_blank");
    if (!printWindow) {
      setStatementExportError("Pop-ups are blocked. Allow pop-ups for this site to open the statement for printing.");
      return;
    }
    try {
      printWindow.document.title = "Preparing customer statement...";
      printWindow.document.body.innerHTML = "<p style=\"font-family:Arial,sans-serif;padding:24px\">Preparing customer statement...</p>";
      const { blob } = await downloadPdf.mutateAsync({ customerId: id, params: dateFilters });
      const url = URL.createObjectURL(blob);
      printWindow.location.replace(url);
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      printWindow.close();
      setStatementExportError(errorMapper(error).userMessage || "Unable to prepare customer statement for printing.");
    }
  };

  const submitPayment = async () => {
    if (!id) return;
    setPaymentError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setPaymentError("Enter a valid amount.");
      return;
    }
    const payload = {
      customerId: id,
      amount: parsedAmount,
      paymentMethod: method,
      paymentDate: new Date(`${paymentDate}T00:00:00.000Z`).toISOString(),
      notes: paymentNotes || undefined,
      cashierId: cashierId || undefined,
      purpose,
      idempotencyKey: crypto.randomUUID()
    } as const;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueuePayment({
        localId: payload.idempotencyKey,
        customerId: id,
        amount: parsedAmount,
        paymentMethod: method,
        paymentDate: payload.paymentDate,
        notes: payload.notes,
        queuedByUserId: currentUser?.id,
        state: "pending"
      });
      setAmount("");
      setPaymentNotes("");
      setCashierId("");
      setOpenPayment(false);
      return;
    }

    try {
      await createPayment.mutateAsync(payload);
      await refreshAll();
      setPaymentActionMessage("Payment recorded successfully.");
      setAmount("");
      setPaymentNotes("");
      setCashierId("");
      setOpenPayment(false);
    } catch (error) {
      setPaymentError(errorMapper(error).userMessage);
    }
  };

  const submitAdjustment = async () => {
    if (!id) return;
    setAdjustmentError(null);
    const parsedAmount = Number(adjustAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setAdjustmentError("Enter a valid amount.");
      return;
    }
    if (!adjustReason.trim()) {
      setAdjustmentError("Reason is required.");
      return;
    }

    try {
      await createAdjustment.mutateAsync({
        customerId: id,
        direction: adjustType,
        amount: parsedAmount,
        adjustmentDate: new Date(`${adjustDate}T00:00:00.000Z`).toISOString(),
        notes: adjustReason.trim(),
        idempotencyKey: crypto.randomUUID()
      });
      await refreshAll();
      setPaymentActionMessage("Adjustment recorded successfully.");
      setAdjustAmount("");
      setAdjustReason("");
      setOpenAdjustment(false);
    } catch (error) {
      setAdjustmentError(errorMapper(error).userMessage);
    }
  };

  const submitReversal = async () => {
    if (!confirmReversePayment || !id) return;
    setReversalError(null);
    setPaymentActionMessage(null);
    try {
      await reversePayment.mutateAsync({
        paymentId: confirmReversePayment.id,
        customerId: id,
        reason: reversalReason.trim()
      });
      await refreshAll();
      setPaymentActionMessage("Customer payment reversed successfully.");
      setConfirmReversePayment(null);
      setReversalReason("");
    } catch (error) {
      setReversalError(errorMapper(error).userMessage);
    }
  };

  if (statement.isLoading && !statement.data) {
    return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><p className="text-sm text-slate-600">Loading customer statement...</p><CardSkeleton /><TableSkeleton rows={8} columns={6} /></div>;
  }
  if (statement.error) return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><RetryState message="Unable to load customer statement. Please refresh and try again." onRetry={() => void statement.refetch()} /></div>;
  if (!statement.data) return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><RetryState message="Unable to load customer statement. Please refresh and try again." onRetry={() => void statement.refetch()} /></div>;

  return (
    <div className="space-y-5">
      <PageBackLink href="/dashboard/customers" label="Back to Customers" />
      {paymentActionMessage ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{paymentActionMessage}</p> : null}
      {statementExportError ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{statementExportError}</p> : null}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-slate-900 md:text-3xl">{statement.data.customer.name}</h2>
            <p className="text-sm text-slate-600">{statement.data.customer.mobile ?? "-"} | {statement.data.customer.district ?? "-"} | GSTIN: {statement.data.customer.gstin ?? "-"}</p>
            <p className="text-xl font-semibold text-rose-600">Outstanding {formatCurrency(outstanding)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canAdjust ? <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 transition" type="button" onClick={() => setOpenPayment(true)}>Record Payment</button> : null}
            {canAdjust ? <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 transition" type="button" onClick={() => setOpenAdjustment(true)}>Adjust Balance</button> : null}
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 transition disabled:opacity-50" type="button" onClick={() => void handlePrint()} disabled={downloadPdf.isPending}>Print</button>
            <ButtonLoader className="onboard-btn-primary" isLoading={downloadPdf.isPending} loadingText="Preparing..." onClick={handleDownload}>Download PDF</ButtonLoader>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label={hasPeriodFilter ? "All-time Sales" : "Total Sales"} value={formatCurrency(purchaseTotal)} />
          <Metric label={hasPeriodFilter ? "All-time Received" : "Total Received"} value={formatCurrency(paymentTotal)} />
          <Metric label="Current Outstanding" value={formatCurrency(outstanding)} tone={outstanding > 0 ? "danger" : "default"} />
          <Metric label="Current Customer Advance" value={formatCurrency(Number(statement.data?.summary?.availableAdvance ?? 0))} tone="success" />
        </div>
        {hasPeriodFilter ? (
          <p className="text-xs text-slate-500">
            Date filters apply to the ledger, opening/closing balance and exported PDF. The account cards above remain current/all-time values.
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 lg:grid-cols-[auto_auto_1fr_auto] lg:items-end">
          <div><p className="mb-1 text-xs font-medium text-slate-600">From Date</p><input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" type="date" value={dateFrom} onChange={(e) => { setQuickRange("CUSTOM"); setDateFrom(e.target.value); setPurchasePage(1); setPaymentPage(1); setTimelinePage(1); }} /></div>
          <div><p className="mb-1 text-xs font-medium text-slate-600">To Date</p><input className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" type="date" value={dateTo} onChange={(e) => { setQuickRange("CUSTOM"); setDateTo(e.target.value); setPurchasePage(1); setPaymentPage(1); setTimelinePage(1); }} /></div>
          <div className="flex flex-wrap gap-2">
            <QuickBtn label="This Month" active={quickRange === "THIS_MONTH"} onClick={() => setRange("THIS_MONTH")} />
            <QuickBtn label="Last Month" active={quickRange === "LAST_MONTH"} onClick={() => setRange("LAST_MONTH")} />
            <QuickBtn label="This Financial Year" active={quickRange === "THIS_FINANCIAL_YEAR"} onClick={() => setRange("THIS_FINANCIAL_YEAR")} />
            <QuickBtn label="Custom" active={quickRange === "CUSTOM"} onClick={() => setQuickRange("CUSTOM")} />
          </div>
          <div className="flex flex-wrap gap-2">
            <QuickBtn label="Split View" active={viewMode === "SPLIT"} onClick={() => setViewMode("SPLIT")} />
            <QuickBtn label="Timeline View" active={viewMode === "TIMELINE"} onClick={() => setViewMode("TIMELINE")} />
          </div>
        </div>
      </section>

      {viewMode === "SPLIT" ? (
        <section className="grid gap-4 lg:grid-cols-2">
          {/* Purchase History Panel */}
          <Panel title="Purchase History" loadingText="Loading purchases..." loading={purchases.isLoading} error={purchases.error ? "Unable to load customer statement. Please refresh and try again." : null} onRetry={() => void purchases.refetch()}>
            {purchaseRows.length === 0 ? <div className="p-4 text-sm text-slate-500">No purchases found.</div> : (
              <>
                <div className="hidden grid-cols-4 gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 md:grid items-center">
                  <span>Invoice & Date</span>
                  <span>Brick & Quantity</span>
                  <span className="text-right">Total Amount</span>
                  <span className="text-right">Action</span>
                </div>
                {purchaseRows.map((row) => (
                  <PurchaseHistoryRow
                    key={row.id}
                    row={row}
                    isExpanded={Boolean(expandedPurchaseIds[row.id])}
                    onToggle={() => toggleExpandPurchase(row.id)}
                  />
                ))}
              </>
            )}
            <PaginationBlock label="Purchases" page={purchases.data?.page ?? purchasePage} pageSize={purchases.data?.pageSize ?? 10} total={purchases.data?.total ?? 0} onPrev={() => setPurchasePage((p) => Math.max(1, p - 1))} onNext={() => setPurchasePage((p) => p + 1)} />
          </Panel>

          {/* Payment History Panel */}
          <Panel title="Payment History" loadingText="Loading payments..." loading={payments.isLoading} error={payments.error ? "Unable to load customer statement. Please refresh and try again." : null} onRetry={() => void payments.refetch()}>
            {paymentRows.length === 0 ? <div className="p-4 text-sm text-slate-500">No payments found.</div> : (
              <>
                <div className="hidden grid-cols-4 gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 md:grid items-center">
                  <span>Receipt & Date</span>
                  <span>Method</span>
                  <span className="text-right">Amount</span>
                  <span className="text-right">Action</span>
                </div>
                {paymentRows.map((row) => (
                  <div key={row.id} className="border-b border-slate-100 transition-colors hover:bg-slate-50/30">
                    {/* Mobile Card */}
                    <div className="space-y-2.5 p-4 md:hidden">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 text-sm">#{row.id.slice(0, 8).toUpperCase()}</span>
                            <PaymentStatusBadge status={row.status} />
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">{new Date(row.paymentDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-bold text-slate-900">{formatCurrency(Number(row.amount))}</p>
                          <p className="text-xs text-slate-600">{row.paymentMethod.replace("_", " ")}</p>
                        </div>
                      </div>
                      {canAdjust && row.status !== "REVERSED" ? (
                        <div className="pt-1 flex justify-end">
                          <button
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50 hover:bg-rose-100 transition"
                            type="button"
                            disabled={reversePayment.isPending}
                            onClick={() => {
                              setReversalError(null);
                              setConfirmReversePayment(row);
                            }}
                          >
                            Reverse Payment
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 text-right">Reversal recorded{row.reversedAt ? ` on ${new Date(row.reversedAt).toLocaleDateString()}` : ""}.</p>
                      )}
                    </div>

                    {/* Desktop Row */}
                    <div className="hidden grid-cols-4 items-center gap-2 px-4 py-3.5 text-sm md:grid">
                      <div className="min-w-0 pr-1">
                        <span className="font-bold text-slate-900 text-sm">#{row.id.slice(0, 8).toUpperCase()}</span>
                        <div className="text-xs text-slate-500 mt-0.5">{new Date(row.paymentDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</div>
                      </div>
                      <div className="text-xs font-semibold text-slate-700">
                        {row.paymentMethod.replace("_", " ")}
                      </div>
                      <div className="text-right pr-1">
                        <div className="font-bold text-slate-900 text-sm">{formatCurrency(Number(row.amount))}</div>
                        <div className="mt-0.5"><PaymentStatusBadge status={row.status} /></div>
                      </div>
                      <div className="flex justify-end">
                        {row.status === "REVERSED" ? (
                          <span className="text-xs text-slate-400 font-medium">Reversed</span>
                        ) : (
                          <button
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50 hover:bg-rose-100 hover:border-rose-300 transition"
                            type="button"
                            disabled={reversePayment.isPending}
                            onClick={() => {
                              setReversalError(null);
                              setConfirmReversePayment(row);
                            }}
                          >
                            Reverse
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
            <PaginationBlock label="Payments" page={payments.data?.page ?? paymentPage} pageSize={payments.data?.pageSize ?? 10} total={payments.data?.total ?? 0} onPrev={() => setPaymentPage((p) => Math.max(1, p - 1))} onNext={() => setPaymentPage((p) => p + 1)} />
          </Panel>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4"><h3 className="text-base font-semibold text-slate-900">Timeline View</h3></div>
          {statement.isFetching ? <div className="p-4"><p className="mb-2 text-sm text-slate-600">Loading customer statement...</p><TableSkeleton rows={5} columns={6} /></div> : null}
          {!statement.isFetching ? (
            <>
              {timelineRows.length === 0 ? <div className="p-4 text-sm text-slate-500">No statement activity available.</div> : (
                <>
                  <div className="hidden grid-cols-[1fr_1fr_1fr_1fr_1fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 md:grid"><span>Date</span><span>Type</span><span>Reference</span><span>Debit</span><span>Credit</span><span>Balance</span></div>
                  {timelineRows.map((row) => (
                    <div key={row.id} className="border-b border-slate-100 px-4 py-3">
                      <div className="space-y-1 text-sm md:hidden"><p className="font-semibold">{new Date(row.createdAt).toLocaleDateString()} | {row.entryType}</p><p>Ref: {row.referenceId ?? "-"}</p><p>Debit: {row.debit}</p><p>Credit: {row.credit}</p><p>Balance: <span className="font-semibold text-rose-600">{row.balanceAfter}</span></p></div>
                      <div className="hidden grid-cols-[1fr_1fr_1fr_1fr_1fr_1fr] gap-2 text-sm md:grid"><span>{new Date(row.createdAt).toLocaleDateString()}</span><span>{row.entryType}</span><span>{row.referenceId ?? "-"}</span><span>{row.debit}</span><span>{row.credit}</span><span className="font-semibold text-rose-600">{row.balanceAfter}</span></div>
                    </div>
                  ))}
                </>
              )}
              <PaginationBlock label="Transactions" page={statement.data.ledger.page} pageSize={statement.data.ledger.pageSize} total={statement.data.ledger.total} onPrev={() => setTimelinePage((p) => Math.max(1, p - 1))} onNext={() => setTimelinePage((p) => p + 1)} />
            </>
          ) : null}
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-600">Loading account summary...</p>
        <div className="grid gap-2 text-sm text-slate-800 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-center">
          <span>Total Sales: <strong>{formatCurrency(purchaseTotal)}</strong></span><span>-</span><span>Total Received: <strong>{formatCurrency(paymentTotal)}</strong></span><span>+</span><span>Adjustments: <strong>{formatCurrency(adjustments)}</strong></span><span>=</span><span>Outstanding Amount</span>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center"><p className="text-sm font-medium text-slate-700">Outstanding Amount</p><p className="text-3xl font-semibold text-rose-600">{formatCurrency(outstanding)}</p></div>
      </section>

      {openPayment ? (
        <Modal title="Record Payment" onClose={() => { setOpenPayment(false); setCashierId(""); }}>
          {paymentError ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{paymentError}</p> : null}
          <div className="grid gap-3 text-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Receipt Amount (₹)</label>
              <input className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-full" placeholder="Enter amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 sm:p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">Payment Purpose</label>
                <span className="text-[11px] font-medium text-slate-500">Choose how the receipt is applied</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label
                  className={`group relative flex min-h-[104px] cursor-pointer items-stretch rounded-2xl border p-4 text-xs font-semibold transition sm:p-4.5 ${
                    purpose !== "ADVANCE"
                      ? "border-amber-500 bg-amber-50/70 text-amber-950 shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="custPaymentPurpose"
                    value="AUTO"
                    checked={purpose !== "ADVANCE"}
                    onChange={() => setPurpose("AUTO")}
                    className="sr-only"
                  />
                  <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
                    <div
                      className={`flex h-14 w-14 flex-none items-center justify-center rounded-full border-2 transition ${
                        purpose !== "ADVANCE" ? "border-blue-600 bg-blue-50" : "border-slate-300 bg-white"
                      }`}
                    >
                      <span
                        className={`h-7 w-7 rounded-full transition ${
                          purpose !== "ADVANCE" ? "bg-blue-600" : "bg-slate-200"
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-sm font-bold leading-tight text-slate-900">Auto</div>
                      <div className={`text-sm leading-snug ${purpose !== "ADVANCE" ? "text-amber-900" : "text-slate-600"}`}>
                        <span className="block font-semibold">Recommended</span>
                        <span className="block font-normal">Apply to due first, then store any extra as advance.</span>
                      </div>
                    </div>
                  </div>
                </label>
                <label
                  className={`group relative flex min-h-[104px] cursor-pointer items-stretch rounded-2xl border p-4 text-xs font-semibold transition sm:p-4.5 ${
                    purpose === "ADVANCE"
                      ? "border-amber-500 bg-amber-50/70 text-amber-950 shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="custPaymentPurpose"
                    value="ADVANCE"
                    checked={purpose === "ADVANCE"}
                    onChange={() => setPurpose("ADVANCE")}
                    className="sr-only"
                  />
                  <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
                    <div
                      className={`flex h-14 w-14 flex-none items-center justify-center rounded-full border-2 transition ${
                        purpose === "ADVANCE" ? "border-amber-600 bg-amber-50" : "border-slate-300 bg-white"
                      }`}
                    >
                      <span
                        className={`h-7 w-7 rounded-full transition ${
                          purpose === "ADVANCE" ? "bg-amber-600" : "bg-slate-200"
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-sm font-bold leading-tight text-slate-900">Pure Advance</div>
                      <div className={`text-sm leading-snug ${purpose === "ADVANCE" ? "text-amber-900" : "text-slate-600"}`}>
                        <span className="block font-normal">Keep the full receipt as available advance.</span>
                        <span className="block font-normal">Outstanding dues stay unchanged.</span>
                      </div>
                    </div>
                  </div>
                </label>
              </div>

              {/* Live Breakdown Preview */}
              {(() => {
                const amtNum = Number(amount || 0);
                if (!amtNum || amtNum <= 0) return null;

                if (purpose === "ADVANCE") {
                  return (
                    <p className="text-xs text-amber-800 bg-amber-100/60 p-2 rounded-lg border border-amber-200 font-medium">
                      Entire receipt of <strong>{formatCurrency(amtNum)}</strong> will be stored as Customer Advance. Existing due remains unchanged.
                    </p>
                  );
                }

                const currentDue = outstanding > 0 ? outstanding : 0;
                const applied = Math.min(amtNum, currentDue);
                const advance = Math.max(0, amtNum - currentDue);

                if (currentDue > 0) {
                  if (advance > 0) {
                    return (
                      <p className="text-xs text-emerald-800 bg-emerald-50 p-2 rounded-lg border border-emerald-200 font-medium">
                        <strong>{formatCurrency(applied)}</strong> clears outstanding receivable, and <strong>{formatCurrency(advance)}</strong> becomes Customer Advance.
                      </p>
                    );
                  }
                  return (
                    <p className="text-xs text-emerald-800 bg-emerald-50 p-2 rounded-lg border border-emerald-200 font-medium">
                      <strong>{formatCurrency(amtNum)}</strong> clears part of outstanding receivable (Remaining due: {formatCurrency(currentDue - amtNum)}).
                    </p>
                  );
                }

                return (
                  <p className="text-xs text-amber-800 bg-amber-100/60 p-2 rounded-lg border border-amber-200 font-medium">
                    <strong>{formatCurrency(amtNum)}</strong> becomes Customer Advance (Outstanding receivable is ₹0).
                  </p>
                );
              })()}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Method</label>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-full" value={method} onChange={(e) => setMethod(e.target.value as "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE")}>
                <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Cashier (Optional)</label>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white w-full" value={cashierId} onChange={(e) => setCashierId(e.target.value)}>
                <option value="">-- Select Cashier (Optional) --</option>
                {activeCashiers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.user.fullName} ({c.plant.name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Date</label>
              <input className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-full" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks</label>
              <textarea className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-full" placeholder="Notes" value={paymentNotes} onChange={(e) => setPaymentNotes(e.target.value)} />
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2"><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => { setOpenPayment(false); setCashierId(""); }}>Cancel</button><ButtonLoader className="onboard-btn-primary" isLoading={createPayment.isPending} loadingText="Saving..." onClick={submitPayment}>Save Payment</ButtonLoader></div>
        </Modal>
      ) : null}

      {openAdjustment && canAdjust ? (
        <Modal title="Adjust Balance" onClose={() => setOpenAdjustment(false)}>
          {adjustmentError ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{adjustmentError}</p> : null}
          <div className="grid gap-2">
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={adjustType} onChange={(e) => setAdjustType(e.target.value as "DEBIT" | "CREDIT")}>
              <option value="DEBIT">Increase Outstanding</option>
              <option value="CREDIT">Reduce Outstanding</option>
            </select>
            <input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Amount" inputMode="decimal" value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} />
            <input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="date" value={adjustDate} onChange={(e) => setAdjustDate(e.target.value)} />
            <textarea className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Reason" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} />
          </div>
          <div className="mt-3 flex justify-end gap-2"><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => setOpenAdjustment(false)}>Cancel</button><ButtonLoader className="onboard-btn-primary" isLoading={createAdjustment.isPending} loadingText="Saving..." onClick={submitAdjustment}>Save Adjustment</ButtonLoader></div>
        </Modal>
      ) : null}

      {confirmReversePayment ? (
        <Modal title="Reverse Payment" onClose={() => { setConfirmReversePayment(null); setReversalReason(""); setReversalError(null); }}>
          {reversalError ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{reversalError}</p> : null}
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p><strong>Receipt No:</strong> {confirmReversePayment.id.slice(0, 8).toUpperCase()}</p>
              <p><strong>Payment Date:</strong> {new Date(confirmReversePayment.paymentDate).toLocaleDateString()}</p>
              <p><strong>Amount:</strong> {formatCurrency(Number(confirmReversePayment.amount))}</p>
              <p><strong>Payment Method:</strong> {confirmReversePayment.paymentMethod.replace("_", " ")}</p>
              <p><strong>Customer:</strong> {statement.data.customer.name}</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Reversing this payment will update customer balances, invoice received amounts, invoice outstanding amounts, and downstream summaries derived from the payment transaction.
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500" htmlFor="reversal-reason">
                Reversal Reason <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="reversal-reason"
                className="min-h-[96px] w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Describe the reason for reversing this payment"
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                disabled={reversePayment.isPending}
              />
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => setConfirmReversePayment(null)} disabled={reversePayment.isPending}>Cancel</button>
            <ButtonLoader className="rounded-lg border border-rose-600 bg-rose-600 px-3 py-2 text-sm text-white" isLoading={reversePayment.isPending} loadingText="Reversing..." onClick={submitReversal} disabled={!reversalReason.trim()}>
              Confirm Reversal
            </ButtonLoader>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function PurchaseHistoryRow({
  row,
  isExpanded,
  onToggle
}: {
  row: CustomerLedgerDto;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const sale = row.sale;
  const items = sale?.items ?? [];
  const totalQty = items.reduce((acc, item) => acc + Number(item.quantity || 0), 0);
  const brickTypesLabel = items.length === 0
    ? "Standard Supply"
    : items.length === 1
    ? items[0].brickName
    : `${items[0].brickName} + ${items.length - 1} more`;

  const formattedDate = new Date(sale?.salesDate || row.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

  const invoiceLabel = sale?.invoiceNumber || (row.referenceId ? row.referenceId.slice(0, 8).toUpperCase() : row.id.slice(0, 8).toUpperCase());
  const debitAmount = Number(row.debit || sale?.totalAmount || 0);
  const bricksAmount = sale ? Number(sale.subtotalAmount || 0) : debitAmount;
  const transportCharge = sale ? Number(sale.transportCharge || 0) : 0;
  const gstAmount = sale ? Number(sale.gstAmount || 0) : 0;
  const totalAmount = sale ? Number(sale.totalAmount || debitAmount) : debitAmount;

  return (
    <div className={`border-b border-slate-100 transition-colors ${isExpanded ? "bg-slate-50/60" : "hover:bg-slate-50/30"}`}>
      {/* Mobile Card Layout */}
      <div className="space-y-3 p-4 md:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-900 text-sm">#{invoiceLabel}</span>
              {sale?.salesStatus ? (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  {sale.salesStatus}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500">{formattedDate}</p>
          </div>
          <div className="text-right">
            <div className="font-bold text-slate-900 text-base">{formatCurrency(debitAmount)}</div>
            {sale?.paymentStatus ? (
              <span className={`inline-block text-[10px] font-semibold uppercase tracking-wider ${
                sale.paymentStatus === "PAID" ? "text-emerald-700" : sale.paymentStatus === "PARTIAL" ? "text-amber-700" : "text-rose-700"
              }`}>
                {sale.paymentStatus}
              </span>
            ) : (
              <span className="text-[11px] text-slate-500">Total</span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100/80">
          <div className="min-w-0">
            <p className="font-medium text-slate-900 text-xs truncate">{brickTypesLabel}</p>
            {totalQty > 0 ? (
              <p className="text-[11px] font-semibold text-amber-700 mt-0.5">
                {totalQty.toLocaleString("en-IN")} pcs
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onToggle}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-xs transition ${
              isExpanded
                ? "border-orange-300 bg-orange-50 text-orange-700"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <span>{isExpanded ? "Hide" : "View Detail"}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${isExpanded ? "rotate-180 text-orange-600" : "text-slate-400"}`} />
          </button>
        </div>
      </div>

      {/* Desktop Row Layout */}
      <div className="hidden grid-cols-4 items-center gap-2 px-4 py-3.5 text-sm md:grid">
        {/* Column 1: Invoice & Date */}
        <div className="min-w-0 pr-1">
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold text-slate-900 text-sm">#{invoiceLabel}</span>
            {sale?.salesStatus ? (
              <span className="rounded-full bg-emerald-50 px-1.5 py-0.2 text-[10px] font-medium text-emerald-700 border border-emerald-200">
                {sale.salesStatus}
              </span>
            ) : null}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{formattedDate}</div>
        </div>

        {/* Column 2: Brick Type (top) & Qty (below) */}
        <div className="min-w-0 pr-1">
          <div className="font-semibold text-slate-800 text-sm truncate" title={items.map(i => i.brickName).join(", ") || brickTypesLabel}>
            {brickTypesLabel}
          </div>
          <div className="text-xs font-semibold text-amber-700 mt-0.5">
            {totalQty > 0 ? `${totalQty.toLocaleString("en-IN")} pcs` : "-"}
          </div>
        </div>

        {/* Column 3: Total Amount */}
        <div className="text-right pr-1">
          <div className="font-bold text-slate-900 text-sm">{formatCurrency(debitAmount)}</div>
          {sale?.paymentStatus ? (
            <div className={`text-[10px] font-semibold uppercase tracking-wider mt-0.5 ${
              sale.paymentStatus === "PAID" ? "text-emerald-700" : sale.paymentStatus === "PARTIAL" ? "text-amber-700" : "text-rose-700"
            }`}>
              {sale.paymentStatus}
            </div>
          ) : null}
        </div>

        {/* Column 4: View Detail Action */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onToggle}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              isExpanded
                ? "border-orange-400 bg-orange-50 text-orange-700 shadow-xs"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <span>{isExpanded ? "Hide" : "View Detail"}</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${isExpanded ? "rotate-180 text-orange-600" : "text-slate-400"}`} />
          </button>
        </div>
      </div>

      {/* Expandable Detail Section Directly Under Row */}
      {isExpanded ? (
        <div className="border-t border-slate-200/80 bg-slate-50/70 p-4 sm:p-5">
          <div className="space-y-3.5">
            {/* Itemized Table with Equal Columns */}
            {items.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full table-fixed text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
                        <th className="w-1/4 px-3.5 py-2.5">Brick Type</th>
                        <th className="w-1/4 px-3.5 py-2.5 text-right">Quantity</th>
                        <th className="w-1/4 px-3.5 py-2.5 text-right">Rate</th>
                        <th className="w-1/4 px-3.5 py-2.5 text-right">Brick Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                      {items.map((item, idx) => (
                        <tr key={item.id ?? idx} className="hover:bg-slate-50/50">
                          <td className="w-1/4 px-3.5 py-2.5">
                            <div className="font-semibold text-slate-900 truncate">{item.brickName}</div>
                            {item.brickCode ? <div className="text-[11px] text-slate-500 truncate">Size: {item.brickCode}</div> : null}
                          </td>
                          <td className="w-1/4 px-3.5 py-2.5 text-right font-medium">
                            {Number(item.quantity).toLocaleString("en-IN")} pcs
                          </td>
                          <td className="w-1/4 px-3.5 py-2.5 text-right text-slate-600">
                            {formatCurrency(Number(item.rate))}
                          </td>
                          <td className="w-1/4 px-3.5 py-2.5 text-right font-bold text-slate-900">
                            {formatCurrency(Number(item.amount))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">Recorded Sale Amount: {formatCurrency(debitAmount)}</p>
                <p className="text-slate-500 mt-0.5">Itemized brick line items were not attached to this transaction record.</p>
              </div>
            )}

            {/* Financial Summary Cards Grid */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Bricks Amount</span>
                <p className="mt-1 text-base font-bold text-slate-900">{formatCurrency(bricksAmount)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Transportation</span>
                  <Truck className="h-3.5 w-3.5 text-slate-400" />
                </div>
                <p className="mt-1 text-base font-bold text-slate-900">{formatCurrency(transportCharge)}</p>
                {sale?.transportNotes ? (
                  <p className="mt-0.5 text-[11px] text-slate-500 truncate" title={sale.transportNotes}>
                    {sale.transportNotes}
                  </p>
                ) : null}
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 shadow-xs">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Total Amount</span>
                <p className="mt-1 text-lg font-extrabold text-emerald-900">{formatCurrency(totalAmount)}</p>
              </div>
            </div>

            {/* Additional Notes / Remarks */}
            {row.notes || sale?.notes ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                <span className="font-semibold">Remarks:</span> {row.notes || sale?.notes}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PaymentStatusBadge({ status }: { status: "ACTIVE" | "REVERSED" }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${status === "REVERSED" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>{status === "REVERSED" ? "Reversed" : "Active"}</span>;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-4" onClick={onClose}>
      <div className="mx-auto my-4 flex w-full max-w-3xl max-h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex flex-shrink-0 items-center justify-between gap-3"><h3 className="text-lg font-semibold text-slate-900">{title}</h3><button className="rounded-lg border border-slate-300 px-2 py-1 text-xs" onClick={onClose} type="button">Close</button></div>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {children}
        </div>
      </div>
    </div>
  );
}

function Panel({ title, children, loadingText, loading, error, onRetry }: { title: string; children: ReactNode; loadingText: string; loading: boolean; error: string | null; onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-4"><h3 className="text-base font-semibold text-slate-900">{title}</h3></div>
      {loading ? <div className="p-4"><p className="mb-2 text-sm text-slate-600">{loadingText}</p><TableSkeleton rows={4} columns={4} /></div> : null}
      {error ? <div className="p-4"><RetryState message={error} onRetry={onRetry} /></div> : null}
      {!loading && !error ? children : null}
    </div>
  );
}

function Metric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "danger" | "success" }) {
  const toneClass = tone === "danger" ? "text-rose-600" : tone === "success" ? "text-emerald-600" : "text-slate-900";
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs text-slate-500 font-medium">{label}</p>
      <p className={`text-2xl font-bold ${toneClass}`}>{value}</p>
    </div>
  );
}

function QuickBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return <button className={`rounded-lg border px-3 py-2 text-sm ${active ? "border-orange-300 bg-orange-50 text-orange-700" : "border-slate-300 text-slate-700"}`} type="button" onClick={onClick}>{label}</button>;
}

function PaginationBlock({ label, page, pageSize, total, onPrev, onNext }: { label: string; page: number; pageSize: number; total: number; onPrev: () => void; onNext: () => void }) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const canPrev = page > 1;
  const canNext = page * pageSize < total;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <span className="text-xs text-slate-600">Showing {from}-{to} of {total} {label}</span>
      <div className="flex items-center gap-2"><button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={!canPrev} onClick={onPrev} type="button">Previous</button><span className="text-sm text-slate-600">Page {page}</span><button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={!canNext} onClick={onNext} type="button">Next</button></div>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
}
