"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Building2, CalendarDays, CheckCircle2, CreditCard, Download, FileText, Landmark, ShieldAlert, WalletCards } from "lucide-react";
import {
  downloadBillingInvoicePdf,
  downloadBillingReceiptPdf,
  getBillingAccount,
  getMySubscription,
  listBillingInvoices,
  listBillingPayments,
  type BillingAccount,
  type BillingInvoice,
  type BillingPayment,
  type TenantSubscriptionView
} from "@/modules/subscription/api";
import { getErrorMessage } from "@/utils/error";

export default function TenantSubscriptionPage() {
  const [subscription, setSubscription] = useState<TenantSubscriptionView | null>(null);
  const [account, setAccount] = useState<BillingAccount | null>(null);
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [payments, setPayments] = useState<BillingPayment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([getMySubscription(), getBillingAccount(), listBillingInvoices(), listBillingPayments()])
      .then(([sub, billingAccount, invoiceRows, paymentRows]) => {
        if (!active) return;
        setSubscription(sub);
        setAccount(billingAccount);
        setInvoices(invoiceRows);
        setPayments(paymentRows);
        setError(null);
      })
      .catch((err) => active && setError(getErrorMessage(err, "Unable to load subscription billing.")))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const latestPaymentByInvoice = useMemo(() => {
    const map = new Map<string, BillingPayment>();
    for (const payment of payments) {
      if (payment.invoiceId && !map.has(payment.invoiceId)) map.set(payment.invoiceId, payment);
    }
    return map;
  }, [payments]);

  const download = async (kind: "invoice" | "receipt", id: string, name: string) => {
    try {
      setDownloading(`${kind}:${id}`);
      const blob = kind === "invoice" ? await downloadBillingInvoicePdf(id) : await downloadBillingReceiptPdf(id);
      saveBlob(blob, `${name}.pdf`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to download the billing document."));
    } finally {
      setDownloading(null);
    }
  };

  if (loading) return <BillingLoading />;
  if (!subscription) return <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">{error ?? "Unable to load subscription."}</div>;

  const blocked = ["SUSPENDED", "EXPIRED", "CANCELLED"].includes(subscription.effectiveStatus);
  const isFree = subscription.plan.code === "FREE" || subscription.plan.price === 0;
  const primaryAction = isFree ? "Upgrade Plan" : blocked ? "Review Plans" : "Change Plan";

  return (
    <div className="space-y-7 pb-10">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Subscription & Billing</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Your BrickOps commercial account</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Plan, renewal, invoices, payment receipts and billing identity in one place.</p>
        </div>
        <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(233,80,14,0.20)]">{primaryAction}<ArrowRight className="ml-2 h-4 w-4" /></Link>
      </div>

      {blocked ? (
        <div className="flex gap-3 rounded-[22px] border border-amber-200 bg-amber-50 p-5 text-amber-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 flex-none" />
          <div><p className="font-bold">Operational changes are currently restricted</p><p className="mt-1 text-sm leading-6">Your retained data remains available according to subscription policy. Review the billing state before attempting another payment.</p></div>
        </div>
      ) : null}
      {error ? <div className="rounded-[22px] border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div> : null}

      <section className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_55px_rgba(15,23,42,0.06)]">
        <div className="grid lg:grid-cols-[1.2fr_0.8fr]">
          <div className="bg-[#0F1B33] p-6 text-white sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-300">Current plan</p>
                <h2 className="mt-2 text-3xl font-bold">{subscription.plan.name}</h2>
                <p className="mt-2 text-sm text-slate-300">{isFree ? "FREE · No card required" : `${subscription.plan.billingCycle} · ${formatMoney(subscription.plan.price, subscription.plan.currency)}`}</p>
              </div>
              <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${blocked ? "bg-amber-400/15 text-amber-200" : "bg-emerald-400/15 text-emerald-200"}`}>{subscription.effectiveStatus}</span>
            </div>
            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <DarkStat icon={<CalendarDays className="h-4 w-4" />} label="Current period ends" value={fmt(subscription.currentPeriodEnd)} />
              <DarkStat icon={<Building2 className="h-4 w-4" />} label="Plant limit" value={subscription.plan.maxPlants === null ? "Flexible" : String(subscription.plan.maxPlants)} />
              <DarkStat icon={<WalletCards className="h-4 w-4" />} label="User limit" value={subscription.plan.maxUsers === null ? "Generous" : String(subscription.plan.maxUsers)} />
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-sm font-bold text-slate-950">What happens next</p>
            <div className="mt-4 space-y-4 text-sm text-slate-600">
              <InfoLine label="Renewal / period end" value={fmt(subscription.currentPeriodEnd)} />
              <InfoLine label="Grace end" value={fmt(subscription.graceEndsAt)} />
              <InfoLine label="Scheduled cancellation" value={subscription.cancelAtPeriodEnd ? "Yes" : "No"} />
            </div>
            <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-xs leading-5 text-slate-600">Plan changes are server-authoritative. Payment confirmation must complete before paid entitlements become active.</div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1fr_0.8fr]">
        <div className="rounded-[28px] border border-slate-200 bg-white p-6 sm:p-7">
          <div className="flex items-center gap-3"><FileText className="h-5 w-5 text-orange-700" /><div><h2 className="font-bold text-slate-950">Invoices</h2><p className="text-sm text-slate-500">Tax/subscription documents generated from immutable billing snapshots.</p></div></div>
          <div className="mt-5 space-y-3">
            {invoices.length ? invoices.slice(0, 10).map((invoice) => {
              const payment = latestPaymentByInvoice.get(invoice.id);
              return (
                <div key={invoice.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div><p className="font-bold text-slate-950">{invoice.invoiceNumber}</p><p className="mt-1 text-xs text-slate-500">{fmt(invoice.issuedAt)} · {invoice.status}</p></div>
                    <div className="text-left sm:text-right"><p className="font-bold text-slate-950">{formatMoney(invoice.totalAmount, invoice.currency)}</p><p className="text-xs text-slate-500">Tax {formatMoney(invoice.totalTax, invoice.currency)}</p></div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" disabled={downloading !== null} onClick={() => download("invoice", invoice.id, invoice.invoiceNumber)} className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download className="mr-1.5 h-3.5 w-3.5" />Invoice PDF</button>
                    {payment?.receiptId ? <button type="button" disabled={downloading !== null} onClick={() => download("receipt", payment.receiptId!, payment.receiptNumber ?? "payment-receipt")} className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download className="mr-1.5 h-3.5 w-3.5" />Receipt</button> : null}
                  </div>
                </div>
              );
            }) : <EmptyState text="No subscription invoices yet. FREE accounts do not need payment documents." />}
          </div>
        </div>

        <div className="space-y-5">
          <section className="rounded-[28px] border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3"><Landmark className="h-5 w-5 text-orange-700" /><h2 className="font-bold text-slate-950">Billing details</h2></div>
            {account ? <div className="mt-5 space-y-3 text-sm text-slate-600"><InfoLine label="Billing name" value={account.billingName} /><InfoLine label="Mobile" value={account.billingMobile} /><InfoLine label="Email" value={account.billingEmail ?? "—"} /><InfoLine label="GSTIN" value={account.gstin ?? "Not provided"} /><InfoLine label="State" value={account.state ?? "—"} /></div> : <EmptyState text="Billing details will be created from the account owner when needed." />}
          </section>

          <section className="rounded-[28px] border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3"><CreditCard className="h-5 w-5 text-orange-700" /><h2 className="font-bold text-slate-950">Recent payments</h2></div>
            <div className="mt-5 space-y-3">
              {payments.length ? payments.slice(0, 6).map((payment) => <div key={payment.id} className="flex items-start justify-between gap-4 rounded-2xl bg-slate-50 p-4"><div><p className="text-sm font-bold text-slate-950">{payment.paymentNumber}</p><p className="mt-1 text-xs text-slate-500">{payment.paymentMethod ?? payment.provider} · {fmt(payment.paidAt)}</p></div><div className="text-right"><p className="text-sm font-bold text-slate-950">{formatMoney(payment.amount, payment.currency)}</p><p className="mt-1 text-xs font-semibold text-emerald-700">{payment.status}</p></div></div>) : <EmptyState text="No paid subscription transactions yet." />}
            </div>
          </section>
        </div>
      </section>

      <section className="rounded-[28px] border border-slate-200 bg-[#F8FAFC] p-6">
        <div className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-600" /><h2 className="font-bold text-slate-950">Included plan capabilities</h2></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(subscription.plan.features).map(([feature, enabled]) => <div key={feature} className={`rounded-xl border px-3 py-3 text-sm ${enabled ? "border-emerald-100 bg-emerald-50 text-slate-700" : "border-slate-200 bg-white text-slate-400"}`}>{humanize(feature)}</div>)}</div>
      </section>
    </div>
  );
}

function DarkStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><div className="flex items-center gap-2 text-slate-300">{icon}<span className="text-xs">{label}</span></div><p className="mt-2 font-bold text-white">{value}</p></div>; }
function InfoLine({ label, value }: { label: string; value: string }) { return <div className="flex items-start justify-between gap-4"><span className="text-slate-500">{label}</span><span className="text-right font-semibold text-slate-900">{value}</span></div>; }
function EmptyState({ text }: { text: string }) { return <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm leading-6 text-slate-500">{text}</div>; }
function BillingLoading() { return <div className="space-y-6"><div className="h-20 animate-pulse rounded-2xl bg-slate-200" /><div className="h-72 animate-pulse rounded-[28px] bg-slate-200" /><div className="grid gap-5 lg:grid-cols-2"><div className="h-96 animate-pulse rounded-[28px] bg-slate-200" /><div className="h-96 animate-pulse rounded-[28px] bg-slate-200" /></div></div>; }
function fmt(value: string | null) { return value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"; }
function formatMoney(amount: number, currency: string) { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount); }
function humanize(value: string) { return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (char) => char.toUpperCase()); }
function saveBlob(blob: Blob, fileName: string) { const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = fileName.replace(/[^a-z0-9._-]+/gi, "-"); document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); }
