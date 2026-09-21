"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RetryState, EmptyState } from "@/components/feedback";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { useCancelSale, useSaleById, useSalesLedgerBySaleId, useSalesReplayWorker } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";
import { useCreateCustomerPayment } from "@/modules/customer/hooks";
import { useCashiers } from "@/modules/cashier/hooks";
import { errorMapper } from "@/utils/error";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { InvoiceShareButton } from "@/modules/customer-communication/components/InvoiceShareButton";

export default function SaleDetailPage() {
  useSalesReplayWorker();
  const params = useParams<{ id: string }>();
  const saleId = params.id;
  const user = useAuthStore((s) => s.user);
  const canManageSales = user?.role?.name === "Owner" || user?.role?.name === "Manager";
  const accessToken = useAuthStore((s) => s.accessToken);
  const scopeKey = user ? `${user.tenantId}:${user.id}` : "anonymous";
  const enqueue = useSalesStore((s) => s.enqueue);
  const queue = useSalesStore((s) => s.queue);
  const scopedQueue = useMemo(() => queue.filter((entry) => entry.scopeKey === scopeKey), [queue, scopeKey]);

  const sale = useSaleById(saleId);
  const ledger = useSalesLedgerBySaleId(saleId, { page: 1, pageSize: 50 });
  const cancelSale = useCancelSale();
  const createPayment = useCreateCustomerPayment();

  const [error, setError] = useState<string | null>(null);
  const [openPayment, setOpenPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("CASH");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [cashierId, setCashierId] = useState("");

  const activePlantId = useAuthStore((s) => s.activePlantId);
  const { data: cashiersList } = useCashiers(activePlantId ? { plantId: activePlantId } : undefined);
  const activeCashiers = useMemo(() => (cashiersList ?? []).filter((c) => c.isActive), [cashiersList]);

  const row = sale.data;
  const itemRows = useMemo(() => row?.items ?? [], [row]);
  const timelineRows = useMemo(() => (ledger.data?.rows ?? []) as any[], [ledger.data]);
  const isMaterialSale = useMemo(() => itemRows.some((item: any) => item.itemType === "MATERIAL" || item.materialId), [itemRows]);

  const summary = useMemo(() => {
    const quantity = itemRows.reduce((sum: number, item: any) => sum + Number(item.quantity ?? 0), 0);
    const lineTotal = itemRows.reduce((sum: number, item: any) => sum + Number(item.amount ?? 0), 0);
    const receivedAmount = Math.max(0, Number(row?.totalAmount ?? 0) - Number(row?.dueAmount ?? 0));
    const cashReceivedAmount = Number(row?.paidAmount ?? 0);
    const trustedCogs = itemRows.filter((item: any) => item.itemType === "MATERIAL" && item.costTrustedSnapshot && item.costAmountSnapshot != null).reduce((sum: number, item: any) => sum + Number(item.costAmountSnapshot ?? 0), 0);
    const allMaterialCostTrusted = isMaterialSale && itemRows.length > 0 && itemRows.every((item: any) => item.itemType === "MATERIAL" && item.costTrustedSnapshot && item.costAmountSnapshot != null);
    return {
      quantity,
      lineTotal,
      transportation: Number(row?.transportCharge ?? 0),
      grandTotal: Number(row?.totalAmount ?? 0),
      receivedAmount,
      cashReceivedAmount,
      advanceUsedAmount: Math.max(0, receivedAmount - cashReceivedAmount),
      dueAmount: Number(row?.dueAmount ?? 0),
      trustedCogs,
      grossMargin: allMaterialCostTrusted ? lineTotal - trustedCogs : null
    };
  }, [isMaterialSale, itemRows, row]);

  const timelineEntries = useMemo(() => {
    const entries = timelineRows.map((entry) => {
      const type = String(entry.ledgerType ?? "");
      if (type === "SALE_CREATED") return { id: entry.id, title: "Sale Created", icon: "[SALE]", description: "Sale has been created successfully.", timestamp: entry.createdAt, actor: entry.createdByUser?.fullName || entry.createdBy || "-" };
      if (type === "STOCK_DEDUCTED") return { id: entry.id, title: "Stock Deducted", icon: "[STOCK]", description: isMaterialSale ? "Purchased-material stock deducted at the server-authoritative inventory cost." : `${summary.quantity} bricks deducted from finished-goods inventory.`, timestamp: entry.createdAt, actor: entry.createdByUser?.fullName || entry.createdBy || "-" };
      if (type === "INVOICE_GENERATED") return { id: entry.id, title: "Invoice Generated", icon: "[INVOICE]", description: `Invoice ${row?.invoiceNumber || "-"} generated successfully.`, timestamp: entry.createdAt, actor: entry.createdByUser?.fullName || entry.createdBy || "-" };
      if (type === "SALE_CANCELLED") return { id: entry.id, title: "Sale Cancelled", icon: "[ALERT]", description: "Sale has been cancelled and server-managed inventory/financial reversal has run.", timestamp: entry.createdAt, actor: entry.createdByUser?.fullName || entry.createdBy || "-" };
      return { id: entry.id, title: "Activity Updated", icon: "[INFO]", description: entry.notes || "Sale ledger updated.", timestamp: entry.createdAt, actor: entry.createdByUser?.fullName || entry.createdBy || "-" };
    });
    if (summary.dueAmount > 0) entries.push({ id: "outstanding", title: "Outstanding Amount", icon: "[ALERT]", description: `Outstanding ${formatCurrency(summary.dueAmount)}`, timestamp: row?.salesDate, actor: "-" });
    return entries;
  }, [isMaterialSale, timelineRows, row?.invoiceNumber, row?.salesDate, summary.dueAmount, summary.quantity]);

  const doCancel = async () => {
    setError(null);
    const idempotencyKey = crypto.randomUUID();
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (isMaterialSale) { setError("Material-sale cancellation requires internet so current weighted-average inventory valuation can be restored safely."); return; }
      enqueue({ scopeKey, kind: "sale-cancel", payload: { saleId, idempotencyKey } });
      return;
    }
    try { await cancelSale.mutateAsync({ saleId, payload: { idempotencyKey } }); }
    catch (err: any) { setError(err?.userMessage ?? err?.message ?? "Cancellation failed"); }
  };

  const handlePrintInvoice = () => window.open(`/dashboard/invoices/${saleId}`, "_blank");
  const handleDownloadPdf = async () => {
    const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1";
    const response = await fetch(`${baseURL}/invoices/${saleId}/pdf`, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined });
    if (!response.ok) { setError("Unable to download invoice PDF right now."); return; }
    const blob = await response.blob(); const pdfUrl = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = pdfUrl; anchor.download = `${row?.invoiceNumber || "invoice"}.pdf`; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(pdfUrl);
  };

  const submitPayment = async () => {
    if (!row?.customerId) return;
    setPaymentError(null);
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) { setPaymentError("Enter a valid amount."); return; }
    try {
      await createPayment.mutateAsync({ customerId: row.customerId, amount: parsedAmount, paymentMethod, paymentDate: new Date(`${paymentDate}T00:00:00.000Z`).toISOString(), notes: notes || undefined, cashierId: cashierId || undefined, idempotencyKey: crypto.randomUUID() });
      await Promise.all([sale.refetch(), ledger.refetch()]); setAmount(""); setNotes(""); setCashierId(""); setOpenPayment(false);
    } catch (err) { setPaymentError(errorMapper(err).userMessage); }
  };

  if (sale.isLoading) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><CardSkeleton /></div>;
  if (sale.error) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><RetryState message="Unable to load sale details. Please refresh and try again." onRetry={() => void sale.refetch()} /></div>;
  if (!row) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><EmptyState title="Sale not found" description="This sale may be unavailable or removed." /></div>;

  return <div className="space-y-5">
    <PageBackLink href="/dashboard/sales" label="Back to Sales" />
    {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

    <section className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="space-y-1"><h2 className="text-3xl font-semibold tracking-tight text-[#0F172A]">{row.invoiceNumber || "-"}</h2><p className="text-lg font-medium text-slate-900">{row.customer?.name || "-"}</p><p className="text-sm text-slate-600">{isMaterialSale ? "Purchased Material Sale" : "Finished Brick Sale"} · {row.invoiceType}</p><p className="text-sm text-slate-600">Sale Date: {new Date(row.salesDate).toLocaleDateString()}</p><span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${row.salesStatus === "COMPLETED" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>{row.salesStatus}</span></div><div className="space-y-2"><p className="text-sm text-slate-600">Outstanding Amount</p><p className="text-3xl font-semibold text-orange-600">{formatCurrency(summary.dueAmount)}</p></div></div></section>

    <section className="rounded-2xl border border-slate-200 bg-white p-4"><h3 className="text-lg font-semibold text-slate-900">Items & Settlement</h3>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2 pr-3">Item</th><th className="py-2 pr-3">Quantity</th><th className="py-2 pr-3">Rate</th><th className="py-2 text-right">Amount</th></tr></thead><tbody>{itemRows.map((item: any, index: number) => {
        const material = item.itemType === "MATERIAL" || Boolean(item.materialId); const name = item.itemNameSnapshot ?? item.itemName ?? item.brickSize?.name ?? (material ? "Purchased material" : "Brick item"); const unit = material ? (item.unitCodeSnapshot ?? item.unitCode ?? "unit") : "bricks";
        return <tr key={item.id ?? index} className="border-b border-slate-100"><td className="py-2 pr-3 font-medium text-slate-900">{name}{material && item.costTrustedSnapshot && item.costAmountSnapshot != null ? <span className="mt-0.5 block text-xs font-normal text-slate-500">COGS {formatCurrency(Number(item.costAmountSnapshot))}</span> : null}</td><td className="py-2 pr-3">{Number(item.quantity)} {unit}</td><td className="py-2 pr-3">{formatCurrency(Number(item.rate))}</td><td className="py-2 text-right font-medium">{formatCurrency(Number(item.amount))}</td></tr>;
      })}</tbody></table></div>
      <div className="mt-4 grid gap-2 border-t border-slate-200 pt-3 text-sm md:grid-cols-2"><p>Items Total: <strong>{formatCurrency(summary.lineTotal)}</strong></p><p>Transportation: <strong>{summary.transportation > 0 ? formatCurrency(summary.transportation) : "-"}</strong></p><p>Grand Total: <strong>{formatCurrency(summary.grandTotal)}</strong></p><p>Received: <strong>{formatCurrency(summary.receivedAmount)}</strong></p><p>Advance Used: <strong>{formatCurrency(summary.advanceUsedAmount)}</strong></p>{summary.grossMargin !== null ? <><p>Trusted COGS: <strong>{formatCurrency(summary.trustedCogs)}</strong></p><p>Gross Margin (before operating expenses): <strong className={summary.grossMargin < 0 ? "text-rose-700" : "text-emerald-700"}>{formatCurrency(summary.grossMargin)}</strong></p></> : null}{row?.cashier ? <p>Cashier: <strong>{row.cashier.name} ({row.cashier.user?.fullName || "No User"})</strong></p> : null}</div>
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-200 p-4"><h3 className="text-lg font-semibold text-slate-900">Activity Timeline</h3></div>{ledger.isLoading ? <div className="p-4"><p className="text-sm text-slate-600">Loading activity timeline...</p><TableSkeleton rows={5} columns={2} /></div> : null}{ledger.error ? <div className="p-4"><RetryState message="Unable to load sale details. Please refresh and try again." onRetry={() => void ledger.refetch()} /></div> : null}{!ledger.isLoading && !ledger.error ? timelineEntries.length ? timelineEntries.map((entry) => <div key={entry.id} className="border-b border-slate-100 px-4 py-3"><p className="font-semibold text-slate-900">{entry.icon} {entry.title}</p><p className="text-sm text-slate-600">{entry.description}</p><p className="text-xs text-slate-500">{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : "-"} | Created by {entry.actor}</p></div>) : <div className="p-4 text-sm text-slate-500">No sale activity found.</div> : null}</section>

    <section className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap gap-2">{canManageSales ? <button className="onboard-btn-primary px-4 py-2" type="button" onClick={() => setOpenPayment(true)}>Record Payment</button> : null}<Link className="rounded-lg border border-slate-300 px-4 py-2 text-sm" href={`/dashboard/customers/${row.customerId}/statement`}>View Customer Statement</Link><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm" type="button" onClick={handlePrintInvoice}>Print Invoice</button><button className="rounded-lg border border-slate-300 px-4 py-2 text-sm" type="button" onClick={() => void handleDownloadPdf()}>Download PDF</button><InvoiceShareButton saleId={row.id} invoiceNumber={row.invoiceNumber} customerName={row.customer?.name} customerMobile={row.customer?.mobile} totalAmount={row.totalAmount} />{canManageSales && row.salesStatus === "COMPLETED" ? <ButtonLoader className="rounded-lg border border-rose-300 px-4 py-2 text-sm text-rose-700" type="button" isLoading={cancelSale.isPending} loadingText="Cancelling..." onClick={() => void doCancel()}>Cancel Sale</ButtonLoader> : null}</div></section>

    {!!scopedQueue.length ? <section className="rounded-2xl border border-slate-200 bg-white p-4"><h3 className="text-lg font-semibold text-slate-900">Offline Queue</h3><div className="mt-3 space-y-2">{scopedQueue.map((item) => <div key={item.localId} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"><span>{item.kind} | {item.state} | queued {Math.max(0, Math.floor((Date.now() - item.createdAt) / 1000))}s ago</span></div>)}</div></section> : null}

    {openPayment && canManageSales ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={() => { setOpenPayment(false); setCashierId(""); }}><div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}><h3 className="text-lg font-semibold text-slate-900">Record Payment</h3>{paymentError ? <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{paymentError}</p> : null}<div className="mt-3 grid gap-2 text-slate-800"><input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /><select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CHEQUE">Cheque</option></select><select className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={cashierId} onChange={(e) => setCashierId(e.target.value)}><option value="">-- Select Cashier (Optional) --</option>{activeCashiers.map((c) => <option key={c.id} value={c.id}>{c.user.fullName} ({c.plant.name})</option>)}</select><input className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} /><textarea className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></div><div className="mt-4 flex justify-end gap-2"><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => { setOpenPayment(false); setCashierId(""); }}>Cancel</button><ButtonLoader className="onboard-btn-primary" isLoading={createPayment.isPending} loadingText="Saving..." onClick={() => void submitPayment()}>Save Payment</ButtonLoader></div></div></div> : null}
  </div>;
}

function formatCurrency(value: number) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value || 0); }
