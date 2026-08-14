"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ButtonLoader, CardSkeleton } from "@/components/ui/loading";
import { EmptyState, RetryState } from "@/components/feedback";
import { salesApi } from "@/modules/sales/api";
import { useInvoiceBySaleId } from "@/modules/sales/hooks";
import { useSalesStore } from "@/modules/sales/store";
import { useAuthStore } from "@/store/auth.store";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";

const RS = "\u20B9";
const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

const formatInr = (value: unknown) => {
  const numeric = Number(value ?? 0);
  if (Number.isNaN(numeric)) return `${RS}0`;
  return `${RS}${inr.format(numeric)}`;
};

const toTitleCase = (value: string) =>
  value
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((token) => token[0]?.toUpperCase() + token.slice(1))
    .join(" ");

export default function InvoiceDetailPage() {
  const params = useParams<{ saleId: string }>();
  const saleId = params.saleId;
  const user = useAuthStore((s) => s.user);
  const { activePlant } = useDashboardLayoutContext();
  const scopeSaleKey = user ? `${user.tenantId}:${user.id}:${saleId}` : "anonymous";
  const cache = useSalesStore((s) => s.invoiceCacheByScopeSale[scopeSaleKey] as any);
  const cacheUpdatedAt = useSalesStore((s) => s.cacheUpdatedAtByScopeSale[scopeSaleKey]);
  const invoice = useInvoiceBySaleId(saleId);
  const [downloadPending, setDownloadPending] = useState(false);

  const row = invoice.data ?? cache;
  const isOfflineFallback = Boolean(invoice.error && cache);
  const itemRows = useMemo(() => row?.items ?? [], [row]);
  const numericDue = Number(row?.dueAmount ?? 0);
  const numericReceived = Math.max(0, Number(row?.totalAmount ?? 0) - numericDue);
  const numericCashPaid = Number(row?.paidAmount ?? 0);
  const numericAdvanceUsed = Math.max(0, numericReceived - numericCashPaid);
  const paymentStatus: "PAID" | "PARTIAL" | "DUE" = numericDue <= 0 ? "PAID" : numericReceived > 0 ? "PARTIAL" : "DUE";
  const customerName = row?.customerName ? toTitleCase(String(row.customerName)) : "-";

  const outstandingCardTone =
    paymentStatus === "PAID"
      ? "border-emerald-200 bg-emerald-50/70"
      : paymentStatus === "PARTIAL"
        ? "border-amber-200 bg-amber-50/70"
        : "border-rose-200 bg-rose-50/70";
  const outstandingTextTone =
    paymentStatus === "PAID" ? "text-emerald-700" : paymentStatus === "PARTIAL" ? "text-amber-700" : "text-rose-600";

  const onDownload = async () => {
    if (!saleId) return;
    setDownloadPending(true);
    try {
      const url = await salesApi.getInvoicePdfUrl(saleId);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${row?.invoiceNumber ?? saleId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadPending(false);
    }
  };

  if (invoice.isLoading && !row) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/sales" label="Back to Sales" />
        <p className="text-sm text-slate-600">Loading receipt...</p>
        <CardSkeleton />
      </div>
    );
  }

  if (invoice.error && !row) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/sales" label="Back to Sales" />
        <RetryState message="Unable to load receipt. Please refresh and try again." onRetry={() => void invoice.refetch()} />
      </div>
    );
  }

  if (!row) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/sales" label="Back to Sales" />
        <EmptyState title="Invoice not found" description="This receipt may not be available." />
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24 md:pb-4">
      <div className="print:hidden">
        <PageBackLink href="/dashboard/sales" label="Back to Sales" />
      </div>

      <section className="invoice-print-root invoice-sheet rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-4 border-b border-dashed border-slate-300 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-16 w-16 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white text-orange-600">
              <span className="text-3xl font-extrabold leading-none">MJ</span>
              <span className="mt-1 h-1 w-9 rounded bg-orange-500" />
              <span className="mt-1 h-1 w-9 rounded bg-orange-500" />
            </div>
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">{activePlant?.name ?? "Company"}</h1>
              <p className="text-sm text-slate-700">
                {[activePlant?.address, activePlant?.district, activePlant?.state].filter(Boolean).join(", ") || "-"}
              </p>
              {activePlant?.mobile ? <p className="text-sm text-slate-700">Mobile: {activePlant.mobile}</p> : null}
              {(activePlant as any)?.gstin ? <p className="text-sm text-slate-700">GSTIN: {(activePlant as any).gstin}</p> : null}
              {(activePlant as any)?.email ? <p className="text-sm text-slate-700">Email: {(activePlant as any).email}</p> : null}
            </div>
          </div>

          <div className="space-y-2 text-left sm:text-right">
            <p className="inline-flex rounded-lg border border-orange-200 bg-orange-50 px-3 py-1 text-xl font-semibold tracking-wide text-orange-700">
              SALES RECEIPT
            </p>
            <p className="text-sm text-slate-700">
              Invoice No: <span className="font-semibold text-slate-900">{row.invoiceNumber}</span>
            </p>
            <p className="text-sm text-slate-700">
              Invoice Date: <span className="font-semibold text-slate-900">{new Date(row.salesDate).toLocaleDateString()}</span>
            </p>
            <p className="text-sm text-slate-700">
              Status:{" "}
              <span
                className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                  paymentStatus === "PAID"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : paymentStatus === "PARTIAL"
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {paymentStatus}
              </span>
            </p>
          </div>
        </header>

        <div className="mt-4 flex items-center justify-between gap-3 print:hidden">
          <p className="text-sm text-slate-600">
            {isOfflineFallback
              ? `Offline snapshot view. Cached ${cacheUpdatedAt ? new Date(cacheUpdatedAt).toLocaleString() : "recently"}.`
              : "Preparing invoice..."}
          </p>
          <div className="flex gap-2">
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => window.print()} type="button">
              Print
            </button>
            <ButtonLoader className="onboard-btn-primary" isLoading={downloadPending} loadingText="Preparing..." onClick={onDownload} type="button">
              Download PDF
            </ButtonLoader>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <h2 className="mb-2 text-base font-semibold text-slate-900">Bill To</h2>
            <p className="text-xl font-semibold tracking-tight text-slate-900">{customerName}</p>
            <p className="text-sm text-slate-700">{row.customerMobile || "-"}</p>
            <p className="text-sm text-slate-700">{row.customerAddress || "-"}</p>
            {row.customerGstin ? <p className="text-sm text-slate-700">GSTIN: {row.customerGstin}</p> : null}
          </section>

          <section className={`rounded-xl border p-4 ${outstandingCardTone}`}>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Outstanding Amount</h2>
            <p className={`mt-1 text-4xl font-bold ${outstandingTextTone}`}>{formatInr(row.dueAmount)}</p>
            <div className="mt-3 border-t border-dashed border-slate-300 pt-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-700">Received</span>
                <span className={numericReceived > 0 ? "font-semibold text-emerald-700" : "font-semibold text-slate-700"}>
                  {formatInr(numericReceived)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-slate-700">Due Amount</span>
                <span className={`font-semibold ${outstandingTextTone}`}>{formatInr(row.dueAmount)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-slate-700">Cash Paid</span>
                <span className="font-semibold text-slate-700">{formatInr(numericCashPaid)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-slate-700">Advance Used</span>
                <span className="font-semibold text-slate-700">{formatInr(numericAdvanceUsed)}</span>
              </div>
            </div>
          </section>
        </div>

        <section className="mt-5 overflow-hidden rounded-xl border border-slate-200">
          <div className="grid grid-cols-4 gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            <span>Brick Type</span>
            <span>Quantity</span>
            <span>Rate</span>
            <span>Amount</span>
          </div>
          {itemRows.length ? (
            itemRows.map((item: any) => (
              <div key={item.id} className="grid grid-cols-4 gap-2 border-b border-slate-100 px-3 py-2 text-sm">
                <span>{item.itemName}</span>
                <span>{item.quantity}</span>
                <span>{formatInr(item.rate)}</span>
                <span>{formatInr(item.amount)}</span>
              </div>
            ))
          ) : (
            <div className="p-3 text-sm text-slate-500">No invoice items available.</div>
          )}
        </section>

        <section className="mt-5 rounded-xl border border-slate-200 p-4">
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Material Total</span>
              <strong>{formatInr(row.subtotalAmount)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Transportation Charge</span>
              <strong>{formatInr(row.transportCharge ?? 0)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">GST</span>
              <strong>{formatInr(row.gstAmount)}</strong>
            </div>
            <div className="my-1 border-t border-dashed border-slate-300" />
            <div className="flex items-center justify-between text-base">
              <span className="font-semibold text-slate-900">Grand Total</span>
              <strong className="text-slate-900">{formatInr(row.totalAmount)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Received</span>
              <strong className="text-emerald-700">{formatInr(numericReceived)}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Outstanding Amount</span>
              <strong className={outstandingTextTone}>{formatInr(row.dueAmount)}</strong>
            </div>
          </div>
        </section>

        {row.transportNotes ? (
          <section className="mt-5 rounded-xl border border-slate-200 p-4">
            <h2 className="text-base font-semibold text-slate-900">Notes</h2>
            <p className="mt-1 text-sm text-slate-700">{row.transportNotes}</p>
          </section>
        ) : null}

        <footer className="mt-6 border-t border-slate-200 pt-4 text-center">
          <p className="text-sm font-medium text-slate-700">Thank You For Your Business</p>
          <p className="mt-1 text-xs text-slate-500">This is a computer-generated receipt.</p>
        </footer>
      </section>

      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 14mm;
          }
          body * {
            visibility: hidden !important;
          }
          .invoice-print-root,
          .invoice-print-root * {
            visibility: visible !important;
          }
          .invoice-print-root {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .invoice-sheet {
            break-inside: avoid;
            page-break-inside: avoid;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>
    </div>
  );
}
