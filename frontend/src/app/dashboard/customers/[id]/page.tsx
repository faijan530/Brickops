"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useCustomerById } from "@/modules/master-data/hooks";
import { useCustomerPaymentQueueSync, useCustomerPayments, useCustomerSummary } from "@/modules/customer/hooks";
import { CardSkeleton } from "@/components/ui/loading";
import { RetryState, EmptyState as FeedbackEmpty } from "@/components/feedback";
import { CustomerQuickLookup } from "@/modules/customer/components/CustomerQuickLookup";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { customerCommunicationApi, type CustomerShareType } from "@/modules/customer-communication/api";
import { ShareComposer } from "@/modules/customer-communication/components/ShareComposer";
import { buildReceiptShareMessage, buildStatementShareMessage, sharePdfOnWeb } from "@/modules/customer-communication/share";

type ShareDraft = {
  type: CustomerShareType;
  entityId: string;
  title: string;
  message: string;
  mobile?: string | null;
  fileName: string;
  loadPdf: () => Promise<Blob>;
};

export default function CustomerDetailPage() {
  useCustomerPaymentQueueSync();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const customer = useCustomerById(id);
  const summary = useCustomerSummary(id);
  const payments = useCustomerPayments({ customerId: id, page: 1, pageSize: 5 });
  const [draft, setDraft] = useState<ShareDraft | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);

  const prepareStatement = async () => {
    if (!customer.data) return;
    setPreparing(true); setShareError(null); setShareStatus(null);
    try {
      const tenant = await customerCommunicationApi.tenant();
      setDraft({
        type: "STATEMENT",
        entityId: id,
        title: "Share customer statement",
        message: buildStatementShareMessage({ businessName: tenant.businessName, customerName: customer.data.name, outstanding: summary.data?.currentOutstanding ?? 0 }),
        mobile: customer.data.mobile,
        fileName: `customer-statement-${customer.data.name}.pdf`,
        loadPdf: () => customerCommunicationApi.statementPdf(id)
      });
    } catch (error: any) { setShareError(error?.userMessage ?? error?.message ?? "Unable to prepare the statement share."); }
    finally { setPreparing(false); }
  };

  const prepareReminder = async () => {
    setPreparing(true); setShareError(null); setShareStatus(null);
    try {
      const preview = await customerCommunicationApi.reminderPreview(id);
      setDraft({
        type: "OUTSTANDING_REMINDER",
        entityId: id,
        title: "Send outstanding reminder",
        message: preview.message,
        mobile: preview.mobile,
        fileName: `customer-statement-${preview.customerName}.pdf`,
        loadPdf: () => customerCommunicationApi.statementPdf(id)
      });
    } catch (error: any) {
      const code = error?.response?.data?.errorCode ?? error?.response?.data?.error?.code;
      setShareError(code === "CUSTOMER_NO_OUTSTANDING" ? "This customer has no outstanding amount. A payment reminder was not created." : (error?.userMessage ?? error?.response?.data?.message ?? error?.message ?? "Unable to prepare the reminder."));
    } finally { setPreparing(false); }
  };

  const prepareReceipt = async (paymentId: string) => {
    setPreparing(true); setShareError(null); setShareStatus(null);
    try {
      const receipt = await customerCommunicationApi.paymentReceipt(paymentId);
      setDraft({
        type: "PAYMENT_RECEIPT",
        entityId: paymentId,
        title: receipt.payment.status === "REVERSED" ? "Share reversed payment receipt" : "Share payment receipt",
        message: buildReceiptShareMessage({
          businessName: receipt.businessName,
          customerName: receipt.payment.customer.name,
          receiptNumber: receipt.receiptNumber,
          amount: receipt.payment.amount,
          currentOutstanding: receipt.currentOutstanding,
          status: receipt.payment.status
        }),
        mobile: receipt.payment.customer.mobile,
        fileName: `${receipt.receiptNumber}.pdf`,
        loadPdf: () => customerCommunicationApi.paymentReceiptPdf(paymentId)
      });
    } catch (error: any) { setShareError(error?.userMessage ?? error?.response?.data?.message ?? error?.message ?? "Unable to prepare the payment receipt."); }
    finally { setPreparing(false); }
  };

  const shareDraft = async (message: string) => {
    if (!draft) return;
    setPreparing(true); setShareError(null); setShareStatus(null);
    try {
      const blob = await draft.loadPdf();
      const result = await sharePdfOnWeb({ blob, fileName: draft.fileName, title: draft.title, message, mobile: draft.mobile });
      setShareStatus(result.message);
      if (result.started) {
        await customerCommunicationApi.recordShareStarted(draft.type, draft.entityId).catch(() => undefined);
      }
    } catch (error: any) { setShareError(error?.userMessage ?? error?.response?.data?.message ?? error?.message ?? "Unable to open the share flow."); }
    finally { setPreparing(false); }
  };

  if (customer.isLoading || summary.isLoading) {
    return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><CardSkeleton /><CardSkeleton /></div>;
  }
  if (customer.error) return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><RetryState message="Unable to load customer details." onRetry={() => void customer.refetch()} /></div>;
  if (!customer.data) return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><FeedbackEmpty title="Customer not found" description="This customer may be inactive or unavailable." /></div>;

  return (
    <div className="space-y-4">
      <PageBackLink href="/dashboard/customers" label="Back to Customers" />
      {shareError ? <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{shareError}</div> : null}
      {shareStatus ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{shareStatus}</div> : null}
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-2xl font-semibold text-slate-900">{customer.data.name}</h2>
        <p className="mt-1 text-sm text-slate-600">{customer.data.mobile ?? "-"} | {customer.data.district ?? "-"} | GSTIN: {customer.data.gstin ?? "-"}</p>
        <p className="mt-1 text-xs text-slate-500">{customer.data.address ?? "-"}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Sales</p><p className="mt-1 text-2xl font-bold text-slate-900 font-mono">₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.totalSales ?? 0))}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Received</p><p className="mt-1 text-2xl font-bold text-emerald-600 font-mono">₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.totalReceived ?? 0))}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Current Outstanding</p><p className={`mt-1 text-2xl font-bold font-mono ${Number(summary.data?.currentOutstanding ?? 0) > 0 ? "text-rose-600" : "text-slate-900"}`}>₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.currentOutstanding ?? 0))}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Available Advance</p><p className="mt-1 text-2xl font-bold text-emerald-600 font-mono">₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.availableAdvance ?? 0))}</p></div>
        </div>

        <div className="mt-4 grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
          <CustomerQuickLookup selectedCustomerId={id} onSelect={(selected) => { if (selected.id !== id) router.push(`/dashboard/customers/${selected.id}`); }} />
          <div className="flex flex-wrap gap-2">
            <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm" type="button" onClick={() => router.push(`/dashboard/customers/${id}/statement`)}>View Statement</button>
            <button className="rounded-lg border border-emerald-300 px-4 py-2 text-sm font-medium text-emerald-800" type="button" disabled={preparing} onClick={() => void prepareStatement()}>Share Statement</button>
            <button className="onboard-btn-primary px-4 py-2 disabled:cursor-not-allowed disabled:opacity-50" type="button" disabled={preparing || Number(summary.data?.currentOutstanding ?? 0) <= 0} title={Number(summary.data?.currentOutstanding ?? 0) <= 0 ? "No outstanding amount to remind" : "Prepare outstanding reminder"} onClick={() => void prepareReminder()}>Send Reminder</button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="text-lg font-semibold text-slate-900">Recent Payments</h3>
        <p className="mt-1 text-sm text-slate-500">Share an authoritative receipt without changing payment or ledger data.</p>
        <div className="mt-3 space-y-2">
          {payments.isLoading ? <p className="text-sm text-slate-500">Loading payments...</p> : null}
          {(payments.data?.rows ?? []).map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p className="font-medium text-slate-900">₹{new Intl.NumberFormat("en-IN").format(Number(payment.amount))} · {payment.paymentMethod}</p><p className="text-xs text-slate-500">{new Date(payment.paymentDate).toLocaleDateString()} · {payment.status}</p></div><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" disabled={preparing} onClick={() => void prepareReceipt(payment.id)}>Share Receipt</button></div>)}
          {!payments.isLoading && !(payments.data?.rows ?? []).length ? <p className="text-sm text-slate-500">No customer payments found.</p> : null}
        </div>
      </section>

      <ShareComposer open={Boolean(draft)} title={draft?.title ?? "Share"} initialMessage={draft?.message ?? ""} busy={preparing} statusMessage={shareStatus} onClose={() => { setDraft(null); setShareStatus(null); }} onShare={shareDraft} />
    </div>
  );
}
