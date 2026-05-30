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

export default function InvoiceDetailPage() {
  const params = useParams<{ saleId: string }>();
  const saleId = params.saleId;
  const user = useAuthStore((s) => s.user);
  const scopeSaleKey = user ? `${user.tenantId}:${user.id}:${saleId}` : "anonymous";
  const cache = useSalesStore((s) => s.invoiceCacheByScopeSale[scopeSaleKey] as any);
  const cacheUpdatedAt = useSalesStore((s) => s.cacheUpdatedAtByScopeSale[scopeSaleKey]);
  const invoice = useInvoiceBySaleId(saleId);
  const [downloadPending, setDownloadPending] = useState(false);

  const row = invoice.data ?? cache;
  const isOfflineFallback = Boolean(invoice.error && cache);

  const itemRows = useMemo(() => row?.items ?? [], [row]);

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

  if (invoice.isLoading && !row) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><CardSkeleton /></div>;
  if (invoice.error && !row) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><RetryState message="Unable to load invoice." onRetry={() => void invoice.refetch()} /></div>;
  if (!row) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><EmptyState title="Invoice not found" description="This invoice may not be available." /></div>;

  return (
    <div className="space-y-4 pb-24 md:pb-4">
      <PageBackLink href="/dashboard/sales" label="Back to Sales" />
      <section className="rounded-2xl border border-slate-200 bg-white p-4 print:border-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900">Invoice {row.invoiceNumber}</h2>
            <p className="text-sm text-slate-600">{new Date(row.salesDate).toLocaleString()} • {row.invoiceType}</p>
            {isOfflineFallback ? <p className="text-xs text-amber-700">Offline snapshot view. Cached {cacheUpdatedAt ? new Date(cacheUpdatedAt).toLocaleString() : "recently"}.</p> : null}
          </div>
          <div className="flex gap-2 print:hidden">
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => window.print()} type="button">Print</button>
            <ButtonLoader className="onboard-btn-primary" isLoading={downloadPending} loadingText="Preparing..." onClick={onDownload} type="button">
              Download PDF
            </ButtonLoader>
          </div>
        </div>

        <div className="mt-4 grid gap-3 text-sm md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3">
            <p className="font-semibold text-slate-900">Bill To</p>
            <p>{row.customerName}</p>
            <p>{row.customerMobile || "-"}</p>
            <p>{row.customerGstin || "-"}</p>
            <p>{row.customerAddress || "-"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 p-3">
            <p>Material Total: <strong>{row.subtotalAmount}</strong></p>
            <p>Transportation Charge: <strong>{row.transportCharge ?? "0"}</strong></p>
            <p>Taxable Amount: <strong>{row.taxableAmount ?? row.subtotalAmount}</strong></p>
            <p>GST: <strong>{row.gstAmount}</strong></p>
            <p>Grand Total: <strong>{row.totalAmount}</strong></p>
            <p>Paid: <strong>{row.paidAmount}</strong></p>
            <p>Due: <strong>{row.dueAmount}</strong></p>
            {row.transportNotes ? <p>Transportation Notes: <strong>{row.transportNotes}</strong></p> : null}
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
          <div className="grid grid-cols-[1.4fr_0.8fr_0.8fr_1fr] gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            <span>Brick Type</span><span>Qty</span><span>Rate</span><span>Amount</span>
          </div>
          {itemRows.length ? itemRows.map((item: any) => (
            <div key={item.id} className="grid grid-cols-[1.4fr_0.8fr_0.8fr_1fr] gap-2 border-b border-slate-100 px-3 py-2 text-sm">
              <span>{item.itemName}</span><span>{item.quantity}</span><span>{item.rate}</span><span>{item.amount}</span>
            </div>
          )) : <div className="p-3 text-sm text-slate-500">No invoice items available.</div>}
        </div>
      </section>
    </div>
  );
}
