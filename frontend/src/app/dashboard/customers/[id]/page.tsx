"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useCustomerById } from "@/modules/master-data/hooks";
import { useCreateCustomerPayment, useCreateCustomerSale, useCustomerLedger, useCustomerPaymentQueueSync, useCustomerPayments, useCustomerSummary } from "@/modules/customer/hooks";
import { useCustomerStore } from "@/modules/customer/store";
import { CardSkeleton, TableSkeleton, ButtonLoader } from "@/components/ui/loading";
import { RetryState, EmptyState as FeedbackEmpty } from "@/components/feedback";
import { errorMapper } from "@/utils/error";
import { useAuthStore } from "@/store/auth.store";
import { computeCreditSalePreview } from "@/modules/customer/credit-sale-calculation";
import { CustomerQuickLookup } from "@/modules/customer/components/CustomerQuickLookup";

const EMPTY_LEDGER_CACHE: Array<{
  id: string;
  entryType: "SALE" | "PAYMENT" | "ADJUSTMENT";
  debit: string;
  credit: string;
  balanceAfter: string;
  referenceType?: "SALE" | "ADJUSTMENT" | "PAYMENT";
  referenceId?: string | null;
  linkedSaleId?: string | null;
  actor?: { id: string; fullName: string; role?: string | null } | null;
  notes?: string | null;
  createdAt: string;
}> = [];

export default function CustomerDetailPage() {
  useCustomerPaymentQueueSync();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const customer = useCustomerById(id);
  const summary = useCustomerSummary(id);

  const [ledgerPage, setLedgerPage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [ledgerEntryType, setLedgerEntryType] = useState<"ALL" | "SALE" | "PAYMENT" | "ADJUSTMENT">("ALL");
  const [paymentMethod, setPaymentMethod] = useState<"ALL" | "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const ledger = useCustomerLedger(id, {
    page: ledgerPage,
    pageSize: 20,
    entryType: ledgerEntryType === "ALL" ? undefined : ledgerEntryType,
    search: ledgerSearch || undefined,
    dateFrom: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
    dateTo: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined
  });

  const payments = useCustomerPayments({
    customerId: id,
    page: paymentPage,
    pageSize: 20,
    search: paymentSearch || undefined,
    paymentMethod: paymentMethod === "ALL" ? undefined : paymentMethod,
    dateFrom: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
    dateTo: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined
  });

  const ledgerByCustomer = useCustomerStore((s) => s.ledgerByCustomer);
  const ledgerCached = id ? ledgerByCustomer[id] ?? EMPTY_LEDGER_CACHE : EMPTY_LEDGER_CACHE;
  const paymentQueue = useCustomerStore((s) => s.queue);
  const saleQueue = useCustomerStore((s) => s.saleQueue);
  const enqueuePayment = useCustomerStore((s) => s.enqueuePayment);
  const enqueueSale = useCustomerStore((s) => s.enqueueSale);
  const updatePaymentState = useCustomerStore((s) => s.updatePaymentState);
  const updateSaleState = useCustomerStore((s) => s.updateSaleState);
  const lastSyncAt = useCustomerStore((s) => s.lastSyncAt);
  const currentUser = useAuthStore((s) => s.user);

  const createPayment = useCreateCustomerPayment();
  const createSale = useCreateCustomerSale();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("CASH");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saleTotalAmount, setSaleTotalAmount] = useState("");
  const [saleReceivedAmount, setSaleReceivedAmount] = useState("");
  const [saleMethod, setSaleMethod] = useState<"CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("CASH");
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));
  const [saleNotes, setSaleNotes] = useState("");
  const [saleError, setSaleError] = useState<string | null>(null);

  const rows = useMemo(() => {
    const serverRows = ((ledger.data as { rows?: typeof ledgerCached } | undefined)?.rows) ?? [];
    return serverRows.length ? serverRows : ledgerCached;
  }, [ledger.data, ledgerCached]);
  const paymentRows = (((payments.data as { rows?: Array<{ id: string; paymentDate: string; paymentMethod: string; amount: string; notes?: string | null; linkedSaleId?: string | null; receivedByUser?: { fullName?: string; role?: { name?: string } | null } | null }> } | undefined)?.rows) ?? []);

  const queueStats = useMemo(() => ({
    pending: paymentQueue.filter((q) => q.state === "pending" || !q.state).length,
    syncing: paymentQueue.filter((q) => q.state === "syncing").length,
    failed: paymentQueue.filter((q) => q.state === "failed").length
  }), [paymentQueue]);
  const saleQueueStats = useMemo(
    () => ({
      pending: saleQueue.filter((q) => q.state === "pending" || !q.state).length,
      syncing: saleQueue.filter((q) => q.state === "syncing").length,
      failed: saleQueue.filter((q) => q.state === "failed").length
    }),
    [saleQueue]
  );
  const salePreview = useMemo(() => {
    const total = Number(saleTotalAmount || 0);
    const received = Number(saleReceivedAmount || 0);
    const computed = computeCreditSalePreview({
      totalAmount: total,
      receivedAmount: received,
      currentOutstanding: Number(summary.data?.currentOutstanding ?? 0)
    });
    return { total, received, ...computed };
  }, [saleTotalAmount, saleReceivedAmount, summary.data?.currentOutstanding]);

  const submitPayment = async () => {
    if (!id) return;
    setFormError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError("Enter a valid amount.");
      return;
    }

    const payload = {
      customerId: id,
      amount: parsedAmount,
      paymentMethod: method,
      paymentDate: new Date(`${paymentDate}T00:00:00.000Z`).toISOString(),
      notes: notes || undefined,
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
      setNotes("");
      return;
    }

    try {
      await createPayment.mutateAsync(payload);
      setAmount("");
      setNotes("");
    } catch (error) {
      setFormError(errorMapper(error).userMessage);
    }
  };

  const submitSale = async () => {
    if (!id) return;
    setSaleError(null);
    const total = Number(saleTotalAmount);
    const received = Number(saleReceivedAmount || 0);
    if (!Number.isFinite(total) || total <= 0) {
      setSaleError("Total amount must be greater than zero.");
      return;
    }
    if (!Number.isFinite(received) || received < 0) {
      setSaleError("Received amount cannot be negative.");
      return;
    }
    if (received > total) {
      setSaleError("Received amount cannot be greater than total amount.");
      return;
    }
    if (received > 0 && !saleMethod) {
      setSaleError("Payment method is required when received amount is entered.");
      return;
    }
    const idempotencyKey = crypto.randomUUID();
    const payload = {
      customerId: id,
      totalAmount: total,
      receivedAmount: received,
      saleDate: new Date(`${saleDate}T00:00:00.000Z`).toISOString(),
      paymentMethod: received > 0 ? saleMethod : undefined,
      notes: saleNotes || undefined,
      idempotencyKey
    } as const;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueSale({
        localId: idempotencyKey,
        customerId: id,
        totalAmount: total,
        receivedAmount: received,
        saleDate: payload.saleDate,
        paymentMethod: payload.paymentMethod,
        notes: payload.notes,
        queuedByUserId: currentUser?.id,
        state: "pending"
      });
      setSaleTotalAmount("");
      setSaleReceivedAmount("");
      setSaleNotes("");
      return;
    }

    try {
      await createSale.mutateAsync(payload);
      setSaleTotalAmount("");
      setSaleReceivedAmount("");
      setSaleNotes("");
    } catch (error) {
      setSaleError(errorMapper(error).userMessage);
    }
  };

  if (customer.isLoading || summary.isLoading || ledger.isLoading) {
    return <div className="space-y-4"><CardSkeleton /><CardSkeleton /><TableSkeleton rows={8} columns={6} /></div>;
  }
  if (customer.error) return <RetryState message="Unable to load customer details." onRetry={() => void customer.refetch()} />;
  if (!customer.data) return <FeedbackEmpty title="Customer not found" description="This customer may be inactive or unavailable." />;

  return (
    <div className="space-y-4 pb-24 md:pb-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-2xl font-semibold text-slate-900">{customer.data.name}</h2>
        <p className="text-sm text-slate-600">{customer.data.mobile ?? "-"} | {customer.data.gstin ?? "-"}</p>
        <p className="text-xs text-slate-500">{customer.data.address ?? "-"}</p>
        <div className="mt-3 grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-end">
          <CustomerQuickLookup
            selectedCustomerId={id}
            onSelect={(selected) => {
              if (selected.id !== id) router.push(`/dashboard/customers/${selected.id}`);
            }}
          />
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => router.push(`/dashboard/customers/${id}/statement`)}>
            View Statement
          </button>
          {lastSyncAt ? <span className="text-xs text-amber-700">Cache sync: {new Date(lastSyncAt).toLocaleString()}</span> : <span className="text-xs text-slate-500">No local cache sync yet</span>}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-5">
          <Metric label="Total Sales" value={summary.data?.totalSales ?? "0"} />
          <Metric label="Total Received" value={summary.data?.totalReceived ?? "0"} />
          <Metric label="Outstanding" value={summary.data?.currentOutstanding ?? "0"} />
          <Metric label="Last Payment" value={summary.data?.lastPaymentDate ? new Date(summary.data.lastPaymentDate).toLocaleDateString() : "-"} />
          <Metric label="Last Sale" value={summary.data?.lastSaleDate ? new Date(summary.data.lastSaleDate).toLocaleDateString() : "-"} />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Record Credit Sale</h3>
        <p className="text-xs text-slate-500">Created by: {currentUser?.fullName ?? "-"} ({currentUser?.role?.name ?? "-"})</p>
        {saleError ? <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{saleError}</p> : null}
        <div className="mt-3 grid gap-2 md:grid-cols-6">
          <input placeholder="Total Amount" inputMode="decimal" value={saleTotalAmount} onChange={(e) => setSaleTotalAmount(e.target.value)} />
          <input placeholder="Received Amount" inputMode="decimal" value={saleReceivedAmount} onChange={(e) => setSaleReceivedAmount(e.target.value)} />
          <select value={saleMethod} onChange={(e) => setSaleMethod(e.target.value as "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE")} disabled={salePreview.received <= 0}>
            <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option>
          </select>
          <input type="date" value={saleDate} onChange={(e) => setSaleDate(e.target.value)} />
          <input className="md:col-span-2" placeholder="Notes" value={saleNotes} onChange={(e) => setSaleNotes(e.target.value)} />
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-4">
          <Metric label="Mode" value={salePreview.mode} />
          <Metric label="Pending" value={salePreview.pendingAmount.toFixed(2)} />
          <Metric label="Current Outstanding" value={String(summary.data?.currentOutstanding ?? "0")} />
          <Metric label="Projected Outstanding" value={salePreview.projectedOutstanding.toFixed(2)} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ButtonLoader className="onboard-btn-primary" isLoading={createSale.isPending} loadingText="Saving..." onClick={submitSale} type="button">Save Sale</ButtonLoader>
          <span className="text-xs text-slate-600">Sale queue: pending {saleQueueStats.pending}, syncing {saleQueueStats.syncing}, failed {saleQueueStats.failed}</span>
        </div>
        {saleQueue.filter((q) => q.state === "failed").map((q) => (
          <div key={q.localId} className="mt-2 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
            <span>Failed queued sale {q.totalAmount} (received {q.receivedAmount}). {q.error ?? "Retry required."}</span>
            <button className="rounded border border-amber-300 px-2 py-1" onClick={() => updateSaleState(q.localId, "pending", null)} type="button">Retry</button>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Record Payment</h3>
        <p className="text-xs text-slate-500">Received by: {currentUser?.fullName ?? "-"} ({currentUser?.role?.name ?? "-"})</p>
        {formError ? <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p> : null}
        <div className="mt-3 grid gap-2 md:grid-cols-5">
          <input placeholder="Amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <select value={method} onChange={(e) => setMethod(e.target.value as "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE")}>
            <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option>
          </select>
          <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          <input className="md:col-span-2" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ButtonLoader className="onboard-btn-primary" isLoading={createPayment.isPending} loadingText="Saving..." onClick={submitPayment} type="button">Save Payment</ButtonLoader>
          <span className="text-xs text-slate-600">Queue: pending {queueStats.pending}, syncing {queueStats.syncing}, failed {queueStats.failed}</span>
          {lastSyncAt ? <span className="text-xs text-amber-700">Last sync: {new Date(lastSyncAt).toLocaleString()}</span> : null}
        </div>
        {paymentQueue.filter((q) => q.state === "failed").map((q) => (
          <div key={q.localId} className="mt-2 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
            <span>Failed queued payment {q.amount} ({q.paymentMethod}). {q.error ?? "Retry required."}</span>
            <button className="rounded border border-amber-300 px-2 py-1" onClick={() => updatePaymentState(q.localId, "pending", null)} type="button">Retry</button>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <h3 className="text-lg font-semibold text-slate-900">Credit Sale Activity</h3>
          <p className="text-xs text-slate-500">Fully paid, partial, and due sales from immutable ledger/payment history.</p>
        </div>
        {rows.filter((r) => r.entryType === "SALE").slice(0, 20).map((saleRow) => {
          const saleAmount = Number(saleRow.debit);
          const settlement = paymentRows.find((p) => new Date(p.paymentDate).toDateString() === new Date(saleRow.createdAt).toDateString() && Number(p.amount) <= saleAmount);
          const receivedAmount = settlement ? Number(settlement.amount) : 0;
          const pendingAmount = Math.max(0, saleAmount - receivedAmount);
          const mode = pendingAmount <= 0 ? "FULLY PAID" : receivedAmount > 0 ? "PARTIAL" : "DUE";
          return (
            <div key={saleRow.id} className="grid grid-cols-5 gap-2 border-b border-slate-100 px-4 py-3 text-sm">
              <span>{new Date(saleRow.createdAt).toLocaleDateString()}</span>
              <span>{saleAmount.toFixed(2)}</span>
              <span>{receivedAmount.toFixed(2)}</span>
              <span>{pendingAmount.toFixed(2)}</span>
              <span className={`font-semibold ${mode === "DUE" ? "text-rose-600" : mode === "PARTIAL" ? "text-amber-600" : "text-emerald-600"}`}>{mode}</span>
            </div>
          );
        })}
        {!rows.some((r) => r.entryType === "SALE") ? <div className="p-4 text-sm text-slate-500">No sales found.</div> : null}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <h3 className="text-lg font-semibold text-slate-900">Customer Ledger</h3>
          <div className="mt-2 grid gap-2 md:grid-cols-5">
            <input placeholder="Search notes/reference/actor" value={ledgerSearch} onChange={(e) => setLedgerSearch(e.target.value)} />
            <select value={ledgerEntryType} onChange={(e) => { setLedgerEntryType(e.target.value as "ALL" | "SALE" | "PAYMENT" | "ADJUSTMENT"); setLedgerPage(1); }}>
              <option value="ALL">All Types</option><option value="SALE">Sale</option><option value="PAYMENT">Payment</option><option value="ADJUSTMENT">Adjustment</option>
            </select>
            <div className="text-xs text-slate-500 md:col-span-3">{ledger.error && ledgerCached.length > 0 ? "Offline/API error. Showing cached immutable ledger snapshot." : "Server ledger history (immutable)."}</div>
          </div>
        </div>
        {(rows.length === 0) ? <div className="p-4 text-sm text-slate-500">No ledger entries found.</div> : rows.map((row) => (
          <div key={row.id} className="grid grid-cols-7 gap-2 border-b border-slate-100 px-4 py-3 text-sm">
            <span>{new Date(row.createdAt).toLocaleDateString()}</span>
            <span>{row.entryType}</span>
            <span>{row.debit}</span>
            <span>{row.credit}</span>
            <span>{row.balanceAfter}</span>
            <span className="truncate">{row.actor?.fullName ?? "-"}</span>
            <span className="truncate">{row.linkedSaleId ?? "-"}</span>
          </div>
        ))}
        <div className="flex items-center justify-end gap-2 p-3">
          <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" disabled={ledgerPage <= 1} onClick={() => setLedgerPage((p) => Math.max(1, p - 1))} type="button">Prev</button>
          <span className="text-sm text-slate-600">Page {ledgerPage}</span>
          <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" disabled={Boolean((ledger.data as { total?: number } | undefined)?.total && ledgerPage * 20 >= ((ledger.data as { total?: number }).total ?? 0))} onClick={() => setLedgerPage((p) => p + 1)} type="button">Next</button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <h3 className="text-lg font-semibold text-slate-900">Payment History</h3>
          <div className="mt-2 grid gap-2 md:grid-cols-5">
            <input placeholder="Search notes/customer/actor" value={paymentSearch} onChange={(e) => { setPaymentSearch(e.target.value); setPaymentPage(1); }} />
            <select value={paymentMethod} onChange={(e) => { setPaymentMethod(e.target.value as any); setPaymentPage(1); }}>
              <option value="ALL">All Methods</option><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option>
            </select>
            <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPaymentPage(1); }} />
            <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPaymentPage(1); }} />
            <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" onClick={() => { setPaymentSearch(""); setPaymentMethod("ALL"); setFromDate(""); setToDate(""); setPaymentPage(1); }} type="button">Clear</button>
          </div>
        </div>
        {(paymentRows.length === 0) ? <div className="p-4 text-sm text-slate-500">No payments found.</div> : paymentRows.map((row) => (
          <div key={row.id} className="grid grid-cols-7 gap-2 border-b border-slate-100 px-4 py-3 text-sm">
            <span>{new Date(row.paymentDate).toLocaleDateString()}</span>
            <span>{row.paymentMethod}</span>
            <span>{row.amount}</span>
            <span className="truncate">{row.receivedByUser?.fullName ?? "-"}</span>
            <span>{row.receivedByUser?.role?.name ?? "-"}</span>
            <span className="truncate">{row.notes ?? "-"}</span>
            <span className="truncate">{row.linkedSaleId ?? "-"}</span>
          </div>
        ))}
        <div className="flex items-center justify-end gap-2 p-3">
          <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" disabled={paymentPage <= 1} onClick={() => setPaymentPage((p) => Math.max(1, p - 1))} type="button">Prev</button>
          <span className="text-sm text-slate-600">Page {(payments.data as { page?: number } | undefined)?.page ?? paymentPage}</span>
          <button className="rounded border border-slate-300 px-3 py-1.5 text-sm" disabled={Boolean((payments.data as { pageSize?: number; total?: number } | undefined)?.total && paymentPage * (((payments.data as { pageSize?: number } | undefined)?.pageSize) ?? 20) >= (((payments.data as { total?: number } | undefined)?.total) ?? 0))} onClick={() => setPaymentPage((p) => p + 1)} type="button">Next</button>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-semibold text-slate-900">{value}</p></div>;
}
