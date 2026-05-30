"use client";

import { ReactNode, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { RetryState } from "@/components/feedback";
import { useCreateCustomerAdjustment, useCreateCustomerPayment, useCustomerLedger, useCustomerPaymentQueueSync, useCustomerPayments, useCustomerStatement, useDownloadCustomerStatementPdf } from "@/modules/customer/hooks";
import { useCustomerStore } from "@/modules/customer/store";
import { useAuthStore } from "@/store/auth.store";
import { errorMapper } from "@/utils/error";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";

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
  const [openPayment, setOpenPayment] = useState(false);
  const [openAdjustment, setOpenAdjustment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [adjustmentError, setAdjustmentError] = useState<string | null>(null);

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("CASH");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentNotes, setPaymentNotes] = useState("");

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
  const downloadPdf = useDownloadCustomerStatementPdf();

  const purchaseRows = purchases.data?.rows ?? [];
  const paymentRows = payments.data?.rows ?? [];
  const timelineRows = statement.data?.ledger.rows ?? [];

  const purchaseTotal = Number(statement.data?.summary?.totalSales ?? 0);
  const paymentTotal = Number(statement.data?.summary?.totalReceived ?? 0);
  const outstanding = Number(statement.data?.summary?.currentOutstanding ?? 0);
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
    const blob = await downloadPdf.mutateAsync({ customerId: id, params: dateFilters });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customer-statement-${id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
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
      setOpenPayment(false);
      return;
    }

    try {
      await createPayment.mutateAsync(payload);
      await refreshAll();
      setAmount("");
      setPaymentNotes("");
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
      setAdjustAmount("");
      setAdjustReason("");
      setOpenAdjustment(false);
    } catch (error) {
      setAdjustmentError(errorMapper(error).userMessage);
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
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-slate-900 md:text-3xl">{statement.data.customer.name}</h2>
            <p className="text-sm text-slate-600">{statement.data.customer.mobile ?? "-"} | {statement.data.customer.district ?? "-"} | GSTIN: {statement.data.customer.gstin ?? "-"}</p>
            <p className="text-xl font-semibold text-rose-600">Outstanding {formatCurrency(outstanding)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => setOpenPayment(true)}>Record Payment</button>
            {canAdjust ? <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => setOpenAdjustment(true)}>Adjust Balance</button> : null}
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => window.print()}>Print</button>
            <ButtonLoader className="onboard-btn-primary" isLoading={downloadPdf.isPending} loadingText="Preparing..." onClick={handleDownload}>Download PDF</ButtonLoader>
          </div>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <Metric label="Total Purchases" value={formatCurrency(purchaseTotal)} />
        <Metric label="Total Payments" value={formatCurrency(paymentTotal)} />
        <Metric label="Outstanding Amount" value={formatCurrency(outstanding)} tone="danger" />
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
          <Panel title="Purchase History" loadingText="Loading purchases..." loading={purchases.isLoading} error={purchases.error ? "Unable to load customer statement. Please refresh and try again." : null} onRetry={() => void purchases.refetch()}>
            {purchaseRows.length === 0 ? <div className="p-4 text-sm text-slate-500">No purchases found.</div> : (
              <>
                <div className="hidden grid-cols-[1fr_1fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 md:grid"><span>Invoice No</span><span>Date</span><span>Amount</span></div>
                {purchaseRows.map((row) => <RowMobileDesktop key={row.id} primary={row.referenceId ?? row.id.slice(0, 8)} date={row.createdAt} amount={formatCurrency(Number(row.debit))} desktopCols={[row.referenceId ?? row.id.slice(0, 8), new Date(row.createdAt).toLocaleDateString(), formatCurrency(Number(row.debit))]} />)}
              </>
            )}
            <PaginationBlock label="Purchases" page={purchases.data?.page ?? purchasePage} pageSize={purchases.data?.pageSize ?? 10} total={purchases.data?.total ?? 0} onPrev={() => setPurchasePage((p) => Math.max(1, p - 1))} onNext={() => setPurchasePage((p) => p + 1)} />
          </Panel>

          <Panel title="Payment History" loadingText="Loading payments..." loading={payments.isLoading} error={payments.error ? "Unable to load customer statement. Please refresh and try again." : null} onRetry={() => void payments.refetch()}>
            {paymentRows.length === 0 ? <div className="p-4 text-sm text-slate-500">No payments found.</div> : (
              <>
                <div className="hidden grid-cols-[1fr_1fr_1fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 md:grid"><span>Receipt No</span><span>Date</span><span>Payment Method</span><span>Amount</span></div>
                {paymentRows.map((row) => <RowMobileDesktop key={row.id} primary={row.id.slice(0, 8)} date={row.paymentDate} amount={formatCurrency(Number(row.amount))} desktopCols={[row.id.slice(0, 8), new Date(row.paymentDate).toLocaleDateString(), row.paymentMethod.replace("_", " "), formatCurrency(Number(row.amount))]} />)}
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
          <span>Total Purchases: <strong>{formatCurrency(purchaseTotal)}</strong></span><span>-</span><span>Total Payments: <strong>{formatCurrency(paymentTotal)}</strong></span><span>+</span><span>Adjustments: <strong>{formatCurrency(adjustments)}</strong></span><span>=</span><span>Outstanding Amount</span>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center"><p className="text-sm font-medium text-slate-700">Outstanding Amount</p><p className="text-3xl font-semibold text-rose-600">{formatCurrency(outstanding)}</p></div>
      </section>

      {openPayment ? (
        <Modal title="Record Payment" onClose={() => setOpenPayment(false)}>
          {paymentError ? <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{paymentError}</p> : null}
          <div className="grid gap-2">
            <input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={method} onChange={(e) => setMethod(e.target.value as "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE")}>
              <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option>
            </select>
            <input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
            <textarea className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Notes" value={paymentNotes} onChange={(e) => setPaymentNotes(e.target.value)} />
          </div>
          <div className="mt-3 flex justify-end gap-2"><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => setOpenPayment(false)}>Cancel</button><ButtonLoader className="onboard-btn-primary" isLoading={createPayment.isPending} loadingText="Saving..." onClick={submitPayment}>Save Payment</ButtonLoader></div>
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
    </div>
  );
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-semibold text-slate-900">{title}</h3><button className="rounded-lg border border-slate-300 px-2 py-1 text-xs" onClick={onClose} type="button">Close</button></div>
        {children}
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

function RowMobileDesktop({ primary, date, amount, desktopCols }: { primary: string; date: string; amount: string; desktopCols: string[] }) {
  return (
    <div className="border-b border-slate-100 px-4 py-3">
      <div className="space-y-1 text-sm md:hidden"><p className="font-semibold">{primary}</p><p className="text-slate-600">{new Date(date).toLocaleDateString()}</p><p>Amount: <span className="font-semibold">{amount}</span></p></div>
      <div className="hidden gap-2 text-sm md:grid" style={{ gridTemplateColumns: `repeat(${desktopCols.length}, minmax(0, 1fr))` }}>
        {desktopCols.map((col, idx) => <span key={`${primary}-${idx}`}>{col}</span>)}
      </div>
    </div>
  );
}

function Metric({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "danger" }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className={`text-2xl font-semibold ${tone === "danger" ? "text-rose-600" : "text-slate-900"}`}>{value}</p></div>;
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
