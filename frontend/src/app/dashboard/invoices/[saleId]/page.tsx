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

const RS = "\u20B9";
const inr = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatInr = (value: unknown) => `${RS}${inr.format(Number(value ?? 0) || 0)}`;
const n = (value: unknown) => Number(value ?? 0) || 0;

const documentLabel = (documentType?: string | null, invoiceType?: string | null) => {
  if (documentType === "TAX_INVOICE") return "TAX INVOICE";
  if (documentType === "BILL_OF_SUPPLY") return "BILL OF SUPPLY";
  if (documentType === "NON_GST_INVOICE") return "NON-GST INVOICE";
  return invoiceType === "GST" ? "GST INVOICE (LEGACY)" : "SALES RECEIPT";
};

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
  const tax = row?.taxSnapshot as any;
  const documentIdentity = row?.documentIdentity as any;
  const taxLines = useMemo(() => (tax?.lines ?? []) as any[], [tax?.lines]);
  const itemRows = useMemo(() => row?.items ?? [], [row?.items]);
  const isOfflineFallback = Boolean(invoice.error && cache);
  const numericDue = n(row?.dueAmount);
  const numericReceived = Math.max(0, n(row?.totalAmount) - numericDue);
  const numericCashPaid = n(row?.paidAmount);
  const numericAdvanceUsed = Math.max(0, numericReceived - numericCashPaid);
  const paymentStatus: "PAID" | "PARTIAL" | "DUE" = numericDue <= 0 ? "PAID" : numericReceived > 0 ? "PARTIAL" : "DUE";
  const sellerName = documentIdentity?.businessName || tax?.sellerBusinessName || tax?.sellerLegalName || "Business";
  const sellerLegalName = documentIdentity?.legalName || tax?.sellerLegalName || null;
  const sellerAddress = documentIdentity?.address || tax?.sellerAddress || "-";
  const sellerGstin = documentIdentity?.gstin || tax?.sellerGstin || null;
  const sellerState = documentIdentity?.state || tax?.sellerState || null;
  const sellerStateCode = documentIdentity?.stateCode || tax?.sellerStateCode || null;
  const sellerPostalCode = documentIdentity?.postalCode || tax?.sellerPostalCode || null;
  const sellerPhone = documentIdentity?.phone || tax?.sellerPhone || null;
  const sellerEmail = documentIdentity?.email || tax?.sellerEmail || null;
  const invoiceTerms = documentIdentity?.invoiceTerms || tax?.invoiceTerms || null;
  const buyerGstin = tax?.buyerGstin || row?.customerGstin || null;
  const isGstV2 = tax?.taxEngineVersion === "GST_V2";
  const showTaxBreakdown = tax?.documentType === "TAX_INVOICE";
  const showHsn = showTaxBreakdown || tax?.documentType === "BILL_OF_SUPPLY";
  const label = documentLabel(tax?.documentType, row?.invoiceType);
  const isCancelled = row?.salesStatus === "CANCELLED";
  const isLegacyIdentityFallback = documentIdentity?.source === "LEGACY_CURRENT_PROFILE";

  const onDownload = async () => {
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
  if (invoice.error && !row) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><RetryState message="Unable to load invoice. Please refresh and try again." onRetry={() => void invoice.refetch()} /></div>;
  if (!row) return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><EmptyState title="Invoice not found" description="This invoice may not be available." /></div>;

  return (
    <div className="space-y-4 pb-24 md:pb-4">
      <div className="print:hidden"><PageBackLink href="/dashboard/sales" label="Back to Sales" /></div>

      <section className="invoice-print-root invoice-sheet rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {isCancelled ? (
          <div className="invoice-print-section mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-rose-800">
            <p className="text-sm font-extrabold tracking-wide">CANCELLED / VOID</p>
            <p className="mt-1 text-xs">Retained for document history only. Original invoice values remain unchanged and must not be treated as an active receivable.</p>
          </div>
        ) : null}

        <header className="invoice-print-section flex flex-col gap-4 border-b border-dashed border-slate-300 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">{sellerName}</h1>
            {sellerLegalName && sellerLegalName !== sellerName ? <p className="text-sm font-medium text-slate-700">Legal Name: {sellerLegalName}</p> : null}
            <p className="max-w-xl text-sm text-slate-700">{sellerAddress}</p>
            {sellerState || sellerPostalCode ? <p className="text-sm text-slate-700">{[sellerState, sellerPostalCode].filter(Boolean).join(" - ")}</p> : null}
            {sellerGstin ? <p className="text-sm font-medium text-slate-800">GSTIN: {sellerGstin}</p> : null}
            {sellerStateCode ? <p className="text-xs text-slate-600">State Code: {sellerStateCode}</p> : null}
            {sellerPhone || sellerEmail ? <p className="text-xs text-slate-600">{[sellerPhone ? `Phone: ${sellerPhone}` : null, sellerEmail ? `Email: ${sellerEmail}` : null].filter(Boolean).join(" · ")}</p> : null}
          </div>
          <div className="space-y-2 text-left sm:text-right">
            <p className="inline-flex rounded-lg border border-orange-200 bg-orange-50 px-3 py-1 text-xl font-semibold tracking-wide text-orange-700">{label}</p>
            <p className="text-sm text-slate-700">Invoice No: <strong className="text-slate-900">{row.invoiceNumber}</strong></p>
            <p className="text-sm text-slate-700">Invoice Date: <strong className="text-slate-900">{new Date(row.salesDate).toLocaleDateString("en-IN")}</strong></p>
            <p className="text-sm text-slate-700">Payment: <strong className={isCancelled ? "text-rose-700" : undefined}>{isCancelled ? "VOID" : paymentStatus}</strong></p>
            {isGstV2 ? <p className="text-xs text-slate-500">Tax Engine: GST V2 · {tax.pricingTaxMode === "INCLUSIVE_OF_TAX" ? "Tax-inclusive rates" : "Tax-exclusive rates"}</p> : null}
          </div>
        </header>

        <div className="mt-4 flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm text-slate-600">{isOfflineFallback ? `Offline snapshot view. Cached ${cacheUpdatedAt ? new Date(cacheUpdatedAt).toLocaleString() : "recently"}.` : "Invoice values and identity are rendered from the saved invoice/tax snapshot."}</p>
            {isLegacyIdentityFallback ? <p className="text-xs text-amber-700">Legacy invoice: seller display identity is taken from the current invoice profile because the original invoice predates identity snapshotting. Historical invoice amounts and tax values are unchanged.</p> : null}
          </div>
          <div className="flex gap-2"><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={() => window.print()} type="button">Print</button><ButtonLoader className="onboard-btn-primary" isLoading={downloadPending} loadingText="Preparing..." onClick={onDownload} type="button">Download PDF</ButtonLoader></div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <section className="invoice-print-section rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <h2 className="mb-2 text-base font-semibold text-slate-900">Bill To</h2>
            <p className="text-xl font-semibold text-slate-900">{tax?.buyerName || row.customerName || "-"}</p>
            <p className="text-sm text-slate-700">{tax?.buyerMobile || row.customerMobile || "-"}</p>
            <p className="text-sm text-slate-700">{tax?.buyerAddress || row.customerAddress || "-"}</p>
            {tax?.buyerState || tax?.buyerPostalCode ? <p className="text-sm text-slate-700">{[tax?.buyerState, tax?.buyerPostalCode].filter(Boolean).join(" - ")}</p> : null}
            {tax?.buyerEmail ? <p className="text-sm text-slate-700">{tax.buyerEmail}</p> : null}
            {buyerGstin ? <p className="text-sm font-medium text-slate-800">GSTIN: {buyerGstin}</p> : null}
            {tax?.buyerStateCode ? <p className="text-xs text-slate-600">Buyer State Code: {tax.buyerStateCode}</p> : null}
            {tax?.placeOfSupplyStateCode ? <p className="text-xs font-medium text-slate-700">Place of Supply: {tax.placeOfSupplyStateCode}</p> : null}
          </section>

          <section className={`invoice-print-section rounded-xl border p-4 ${isCancelled ? "border-rose-200 bg-rose-50/70" : numericDue <= 0 ? "border-emerald-200 bg-emerald-50/70" : "border-rose-200 bg-rose-50/70"}`}>
            {isCancelled ? <><h2 className="text-sm font-semibold uppercase tracking-wide text-rose-700">Document Status</h2><p className="mt-1 text-4xl font-bold text-rose-700">VOID</p></> : <><h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">Outstanding Amount</h2><p className={`mt-1 text-4xl font-bold ${numericDue <= 0 ? "text-emerald-700" : "text-rose-600"}`}>{formatInr(row.dueAmount)}</p></>}
            <div className="mt-3 border-t border-dashed border-slate-300 pt-3 text-sm">
              <SummaryLine label="Received at issue" value={formatInr(numericReceived)} />
              <SummaryLine label="Cash/Current Receipt" value={formatInr(numericCashPaid)} />
              <SummaryLine label="Advance Used" value={formatInr(numericAdvanceUsed)} />
            </div>
          </section>
        </div>

        <section className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
          <div className={`grid min-w-[760px] ${showTaxBreakdown ? "grid-cols-[1.5fr_0.8fr_0.8fr_0.8fr_0.7fr_0.9fr]" : showHsn ? "grid-cols-[1.6fr_0.8fr_0.8fr_0.8fr_1fr]" : "grid-cols-4"} gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700`}>
            <span>Item</span>{showHsn ? <span>HSN</span> : null}<span>Quantity</span><span>Rate</span>{showTaxBreakdown ? <span>GST Rate</span> : null}<span>Amount</span>
          </div>
          {itemRows.length ? itemRows.map((item: any, index: number) => {
            const taxLine = taxLines[index];
            return <div key={item.id ?? index} className={`invoice-item-row grid min-w-[760px] ${showTaxBreakdown ? "grid-cols-[1.5fr_0.8fr_0.8fr_0.8fr_0.7fr_0.9fr]" : showHsn ? "grid-cols-[1.6fr_0.8fr_0.8fr_0.8fr_1fr]" : "grid-cols-4"} gap-2 border-b border-slate-100 px-3 py-2 text-sm`}>
              <span>{item.itemName || taxLine?.itemName || "Sale item"}</span>
              {showHsn ? <span>{taxLine?.hsnCode || "-"}</span> : null}
              <span>{item.quantity}</span>
              <span>{formatInr(item.rate)}</span>
              {showTaxBreakdown ? <span>{n(taxLine?.gstRate).toFixed(2)}%</span> : null}
              <span>{formatInr(item.amount)}</span>
            </div>;
          }) : <div className="p-3 text-sm text-slate-500">No invoice items available.</div>}
        </section>

        {showTaxBreakdown && taxLines.length ? (
          <section className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <div className="grid min-w-[760px] grid-cols-[1.4fr_0.8fr_0.8fr_0.8fr_0.8fr] gap-2 border-b bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"><span>Taxable Item</span><span>Taxable Value</span><span>CGST</span><span>SGST</span><span>IGST</span></div>
            {taxLines.map((line: any, index: number) => <div key={`${line.lineIndex ?? index}-tax`} className="invoice-item-row grid min-w-[760px] grid-cols-[1.4fr_0.8fr_0.8fr_0.8fr_0.8fr] gap-2 border-b border-slate-100 px-3 py-2 text-sm"><span>{line.itemName} <span className="text-xs text-slate-500">({line.taxability})</span></span><span>{formatInr(line.taxableValue)}</span><span>{formatInr(line.cgstAmount)}</span><span>{formatInr(line.sgstAmount)}</span><span>{formatInr(line.igstAmount)}</span></div>)}
          </section>
        ) : null}

        <section className="invoice-print-section mt-5 ml-auto max-w-xl rounded-xl border border-slate-200 p-4">
          <div className="space-y-2 text-sm">
            <SummaryLine label="Items Total" value={formatInr(row.subtotalAmount)} />
            <SummaryLine label="Transportation Charge" value={formatInr(row.transportCharge ?? 0)} />
            {showTaxBreakdown ? <SummaryLine label="Taxable Amount" value={formatInr(row.taxableAmount ?? row.subtotalAmount)} /> : null}
            {showTaxBreakdown ? <><SummaryLine label="CGST" value={formatInr(tax?.cgstAmount)} /><SummaryLine label="SGST" value={formatInr(tax?.sgstAmount)} /><SummaryLine label="IGST" value={formatInr(tax?.igstAmount)} /></> : null}
            <div className="my-1 border-t border-dashed border-slate-300" />
            <SummaryLine label="Grand Total" value={formatInr(row.totalAmount)} strong />
            {row.amountInWords ? <p className="pt-1 text-xs leading-5 text-slate-600"><strong>Amount in words:</strong> {row.amountInWords}</p> : null}
            <SummaryLine label="Received at issue" value={formatInr(numericReceived)} />
            <SummaryLine label={isCancelled ? "Outstanding at issue" : "Outstanding"} value={formatInr(row.dueAmount)} strong={!isCancelled && numericDue > 0} />
          </div>
        </section>

        {row.transportNotes ? <section className="invoice-print-section mt-5 rounded-xl border border-slate-200 p-4"><h2 className="text-base font-semibold text-slate-900">Transportation Notes</h2><p className="mt-1 text-sm text-slate-700">{row.transportNotes}</p></section> : null}
        {invoiceTerms ? <section className="invoice-print-section mt-5 rounded-xl border border-slate-200 p-4"><h2 className="text-base font-semibold text-slate-900">Terms / Notes</h2><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{invoiceTerms}</p></section> : null}
        <footer className="invoice-print-section mt-6 border-t border-slate-200 pt-4 text-center"><p className="text-sm font-medium text-slate-700">Thank You For Your Business</p><p className="mt-1 text-xs text-slate-500">Computer-generated document. Issued identity and tax values are preserved from the posted invoice snapshot.</p></footer>
      </section>

      <style jsx global>{`@media print {@page {size:A4;margin:14mm;} body * {visibility:hidden !important;} .invoice-print-root,.invoice-print-root * {visibility:visible !important;} .invoice-print-root {position:absolute;left:0;top:0;width:100%;} .invoice-sheet {-webkit-print-color-adjust:exact;print-color-adjust:exact;} .invoice-print-section,.invoice-item-row {break-inside:avoid;page-break-inside:avoid;}}`}</style>
    </div>
  );
}

function SummaryLine({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex items-center justify-between gap-4"><span className={strong ? "font-semibold text-slate-900" : "text-slate-600"}>{label}</span><span className={strong ? "font-bold text-slate-900" : "font-semibold text-slate-800"}>{value}</span></div>;
}
