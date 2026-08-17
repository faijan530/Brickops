"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, Loader2, ReceiptText, ShieldCheck } from "lucide-react";
import {
  downloadBillingInvoicePdf,
  downloadBillingReceiptPdf,
  getCheckoutStatus,
  listBillingInvoices,
  listBillingPayments,
  type BillingInvoice,
  type BillingPayment,
  type CheckoutView
} from "@/modules/subscription/api";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 p-8 text-white">Loading confirmation...</div>}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const checkoutId = searchParams.get("checkoutId") ?? "";
  const onboarding = useAuthStore((state) => state.onboarding);
  const [checkout, setCheckout] = useState<CheckoutView | null>(null);
  const [invoice, setInvoice] = useState<BillingInvoice | null>(null);
  const [payment, setPayment] = useState<BillingPayment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<"invoice" | "receipt" | null>(null);

  useEffect(() => {
    if (!checkoutId) {
      setError("Checkout reference is missing.");
      return;
    }

    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const refresh = async () => {
      try {
        const current = await getCheckoutStatus(checkoutId);
        if (!active) return;
        setCheckout(current);
        setError(null);

        if (current.status === "COMPLETED") {
          const [invoices, payments] = await Promise.all([listBillingInvoices(), listBillingPayments()]);
          if (!active) return;
          setInvoice(invoices.find((row) => row.checkoutSessionId === checkoutId) ?? null);
          setPayment(payments.find((row) => row.checkoutSessionId === checkoutId) ?? null);
          return;
        }

        if (["FAILED", "CANCELLED", "EXPIRED"].includes(current.status)) return;
        attempts += 1;
        if (attempts < 20) timer = setTimeout(refresh, 1500);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, "Unable to refresh payment confirmation."));
      }
    };

    void refresh();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [checkoutId]);

  const destination = useMemo(() => {
    if (!onboarding?.plantSetupCompleted) return "/onboarding/plant";
    if (!onboarding?.masterSetupCompleted) return "/onboarding/setup";
    return "/dashboard";
  }, [onboarding]);

  const download = async (kind: "invoice" | "receipt") => {
    try {
      setDownloading(kind);
      if (kind === "invoice" && invoice) {
        saveBlob(await downloadBillingInvoicePdf(invoice.id), `${invoice.invoiceNumber}.pdf`);
      } else if (kind === "receipt" && payment?.receiptId) {
        saveBlob(await downloadBillingReceiptPdf(payment.receiptId), `${payment.receiptNumber ?? "payment-receipt"}.pdf`);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to download the billing document."));
    } finally {
      setDownloading(null);
    }
  };

  const completed = checkout?.status === "COMPLETED";
  const terminalFailure = checkout && ["FAILED", "CANCELLED", "EXPIRED"].includes(checkout.status);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_50%_0%,rgba(22,163,106,0.10),transparent_30%),#F7F9FC] px-4 py-10 sm:py-16">
      <main className="mx-auto max-w-3xl">
        <div className="rounded-[32px] border border-slate-200 bg-white p-6 text-center shadow-[0_28px_90px_rgba(15,23,42,0.10)] sm:p-10">
          {completed ? (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 className="h-8 w-8" /></div>
              <p className="mt-6 text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">Subscription active</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Your BrickOps subscription is confirmed</h1>
              <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600">BrickOps verified the payment server-side and activated the subscription. Your billing records are stored in your account.</p>

              <div className="mt-7 grid gap-3 text-left sm:grid-cols-3">
                <MiniCard label="Amount paid" value={checkout ? formatMoney(checkout.totalDue, checkout.currency) : "—"} />
                <MiniCard label="Billing cycle" value={checkout?.billingCycle === "YEARLY" ? "Annual" : "Monthly"} />
                <MiniCard label="Status" value="Confirmed" />
              </div>

              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => download("invoice")} disabled={!invoice || downloading !== null} className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
                  {downloading === "invoice" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}Download Invoice
                </button>
                <button type="button" onClick={() => download("receipt")} disabled={!payment?.receiptId || downloading !== null} className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">
                  {downloading === "receipt" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ReceiptText className="mr-2 h-4 w-4" />}Download Receipt
                </button>
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Link href={destination} className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(233,80,14,0.22)]">Continue to BrickOps</Link>
                <Link href="/dashboard/subscription" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-slate-950 px-6 text-sm font-semibold text-white">Open Billing Center</Link>
              </div>

              <div className="mt-7 flex items-start gap-3 rounded-2xl bg-slate-50 p-4 text-left text-sm leading-6 text-slate-600">
                <ShieldCheck className="mt-0.5 h-5 w-5 flex-none text-emerald-600" />
                <span>Invoice and receipt history remain available under Subscription & Billing. Provider references are retained for support and reconciliation.</span>
              </div>
            </>
          ) : terminalFailure ? (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700"><ReceiptText className="h-8 w-8" /></div>
              <h1 className="mt-6 text-3xl font-bold text-slate-950">Payment was not completed</h1>
              <p className="mt-3 text-slate-600">Your account and selected plan are safe. Return to pricing or billing and retry without creating a duplicate subscription.</p>
              <Link href="/pricing" className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white">Back to Pricing</Link>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-blue-700"><Loader2 className="h-8 w-8 animate-spin" /></div>
              <p className="mt-6 text-sm font-bold uppercase tracking-[0.16em] text-blue-700">Confirming securely</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">We’re verifying your payment</h1>
              <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-600">Please do not pay again. This page refreshes the internal checkout status while provider verification completes.</p>
            </>
          )}

          {error ? <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div> : null}
        </div>
      </main>
    </div>
  );
}

function MiniCard({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 font-bold text-slate-950">{value}</p></div>;
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName.replace(/[^a-z0-9._-]+/gi, "-");
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
