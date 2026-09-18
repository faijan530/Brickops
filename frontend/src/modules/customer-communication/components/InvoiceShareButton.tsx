"use client";

import { useState } from "react";
import { customerCommunicationApi } from "../api";
import { buildInvoiceShareMessage, sharePdfOnWeb } from "../share";
import { ShareComposer } from "./ShareComposer";

export function InvoiceShareButton(props: { saleId: string; invoiceNumber?: string | null; customerName?: string | null; customerMobile?: string | null; totalAmount: number | string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const prepare = async () => {
    setBusy(true); setStatus(null);
    try {
      const [tenant, sale] = await Promise.all([
        customerCommunicationApi.tenant(),
        customerCommunicationApi.saleStatus(props.saleId)
      ]);
      const baseMessage = buildInvoiceShareMessage({ businessName: tenant.businessName, invoiceNumber: props.invoiceNumber, customerName: props.customerName, totalAmount: props.totalAmount });
      setMessage(sale.salesStatus === "CANCELLED" ? `CANCELLED / HISTORICAL DOCUMENT\n${baseMessage}\nThis sale has been cancelled in BrickOps.` : baseMessage);
      setOpen(true);
    } catch (error: any) { setStatus(error?.userMessage ?? error?.response?.data?.message ?? error?.message ?? "Unable to prepare invoice sharing."); }
    finally { setBusy(false); }
  };

  const share = async (editedMessage: string) => {
    setBusy(true); setStatus(null);
    try {
      const blob = await customerCommunicationApi.invoicePdf(props.saleId);
      const result = await sharePdfOnWeb({ blob, fileName: `${props.invoiceNumber || `invoice-${props.saleId}`}.pdf`, title: "Share invoice", message: editedMessage, mobile: props.customerMobile });
      setStatus(result.message);
      if (result.started) await customerCommunicationApi.recordShareStarted("INVOICE", props.saleId).catch(() => undefined);
    } catch (error: any) { setStatus(error?.userMessage ?? error?.response?.data?.message ?? error?.message ?? "Unable to open invoice sharing."); }
    finally { setBusy(false); }
  };

  return <>
    <button className="rounded-lg border border-emerald-300 px-4 py-2 text-sm font-medium text-emerald-800" type="button" disabled={busy} onClick={() => void prepare()}>{busy ? "Preparing..." : "Share Invoice"}</button>
    {status && !open ? <span className="self-center text-xs text-slate-600">{status}</span> : null}
    <ShareComposer open={open} title="Share invoice" initialMessage={message} busy={busy} statusMessage={status} onClose={() => { setOpen(false); setStatus(null); }} onShare={share} />
  </>;
}
