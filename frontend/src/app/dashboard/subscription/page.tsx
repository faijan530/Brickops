"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Landmark,
  Loader2,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import {
  downloadBillingInvoicePdf,
  downloadBillingReceiptPdf,
  getBillingAccount,
  getMySubscription,
  getPublicPlans,
  listBillingInvoices,
  listBillingPayments,
  type BillingAccount,
  type BillingInvoice,
  type BillingPayment,
  type TenantSubscriptionView
} from "@/modules/subscription/api";
import { getErrorMessage } from "@/utils/error";

type Cycle = "MONTHLY" | "YEARLY";
type PublicPrice = { priceVersionId: string; billingCycle: string; amount: number; currency: string; version: number; taxBehavior: string };
type PublicPlan = {
  id: string;
  code: string;
  name: string;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Record<string, boolean>;
  sortOrder: number;
  isRecommended: boolean;
  ctaMode: string;
  annualSavingPercent: number;
  prices: PublicPrice[];
};

type LoadedData = {
  subscription: TenantSubscriptionView;
  billingAccount: BillingAccount;
  invoices: BillingInvoice[];
  payments: BillingPayment[];
  plans: PublicPlan[];
};

export default function SubscriptionPage() {
  const [data, setData] = useState<LoadedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cycle, setCycle] = useState<Cycle>("YEARLY");
  const [downloading, setDownloading] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const [subscription, billingAccount, invoices, payments, plans] = await Promise.all([
        getMySubscription(),
        getBillingAccount(),
        listBillingInvoices(),
        listBillingPayments(),
        getPublicPlans()
      ]);
      setData({
        subscription,
        billingAccount,
        invoices,
        payments,
        plans: (plans as PublicPlan[]).filter((plan) => plan.code !== "LEGACY").sort((a, b) => a.sortOrder - b.sortOrder)
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load Subscription & Billing."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const bestAnnualSaving = useMemo(
    () => Math.max(0, ...(data?.plans ?? []).map((plan) => plan.annualSavingPercent ?? 0)),
    [data?.plans]
  );

  const download = async (kind: "invoice" | "receipt", id: string, fileName: string) => {
    try {
      setDownloading(`${kind}:${id}`);
      const blob = kind === "invoice" ? await downloadBillingInvoicePdf(id) : await downloadBillingReceiptPdf(id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, `Unable to download ${kind}.`));
    } finally {
      setDownloading(null);
    }
  };

  if (loading) return <BillingSkeleton />;

  if (!data) {
    return (
      <div className="mx-auto max-w-3xl rounded-[28px] border border-red-200 bg-white p-7 shadow-sm">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-red-700">Subscription & Billing</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-950">We could not load your billing workspace</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{error ?? "Please retry. Your current subscription has not been changed."}</p>
        <button type="button" onClick={() => void load()} className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white"><RefreshCw className="mr-2 h-4 w-4" />Retry</button>
      </div>
    );
  }

  const { subscription, billingAccount, invoices, payments, plans } = data;
  const isFree = subscription.plan.code === "FREE";
  const statusTone = statusStyle(subscription.effectiveStatus);

  return (
    <div className="mx-auto max-w-[1180px] space-y-7 pb-12">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Subscription & Billing</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl">Manage your BrickOps plan with confidence</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">See your current plan, compare upgrades or downgrades, review billing identity and keep invoices and payment receipts in one place.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw className="mr-2 h-4 w-4" />Refresh</button>
      </header>

      {error ? <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div> : null}

      <section className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_90%_0%,rgba(233,80,14,0.16),transparent_35%),linear-gradient(135deg,#0F1B33_0%,#172643_100%)] p-6 text-white shadow-[0_26px_80px_rgba(15,27,51,0.18)] sm:p-8">
        <div className="relative z-10 grid gap-7 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-slate-200">Current plan</span>
              <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${statusTone}`}>{subscription.effectiveStatus.replace(/_/g, " ")}</span>
              {isFree ? <span className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-200">No card required</span> : null}
            </div>
            <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
              <h2 className="text-4xl font-bold tracking-[-0.04em]">{subscription.plan.name}</h2>
              <span className="pb-1 text-sm font-semibold text-slate-300">{subscription.plan.code}</span>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">{isFree ? "Use core BrickOps operations without a payment method. Upgrade only when your factory needs more capability." : "Your paid plan remains governed by server-verified subscription and provider payment state."}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#change-plan" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(233,80,14,0.24)]">{isFree ? "Upgrade Plan" : "Change Plan"}<ArrowRight className="ml-2 h-4 w-4" /></a>
              <a href="#history" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white">Billing History</a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Metric icon={<CalendarDays className="h-4 w-4" />} label="Current period ends" value={formatDate(subscription.currentPeriodEnd)} dark />
            <Metric icon={<Landmark className="h-4 w-4" />} label="Plant limit" value={subscription.plan.maxPlants ?? "Flexible"} dark />
            <Metric icon={<CreditCard className="h-4 w-4" />} label="Billing cycle" value={isFree ? "Free" : humanize(subscription.plan.billingCycle)} dark />
            <Metric icon={<ShieldCheck className="h-4 w-4" />} label="User limit" value={subscription.plan.maxUsers ?? "Flexible"} dark />
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_55px_rgba(15,23,42,0.05)]">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Billing identity</p><h2 className="mt-2 text-xl font-bold text-slate-950">Invoice details</h2></div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-orange-700"><FileText className="h-5 w-5" /></div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Detail label="Billing name" value={billingAccount.billingName} />
            <Detail label="Mobile" value={billingAccount.billingMobile} />
            <Detail label="Billing email" value={billingAccount.billingEmail ?? "Not provided"} />
            <Detail label="GSTIN" value={billingAccount.gstin ?? "Not provided"} />
            <Detail label="State" value={billingAccount.state ?? "Not provided"} />
            <Detail label="Postal code" value={billingAccount.postalCode ?? "Not provided"} />
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-500">Billing-detail changes affect future documents only. Historical invoice/receipt snapshots remain unchanged.</p>
        </article>

        <article className="rounded-[28px] border border-emerald-200 bg-[linear-gradient(145deg,#ecfdf5_0%,#ffffff_80%)] p-6 shadow-[0_18px_55px_rgba(15,23,42,0.04)]">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><ShieldCheck className="h-5 w-5" /></div>
          <h2 className="mt-5 text-xl font-bold text-slate-950">Billing safety built into the flow</h2>
          <ul className="mt-5 space-y-3 text-sm leading-6 text-slate-600">
            {["Server-owned plan prices and tax totals", "Provider-verified payment before activation", "No second paid subscription during plan change", "Invoice and receipt stored as immutable billing snapshots"].map((item) => <li key={item} className="flex gap-2.5"><CheckCircle2 className="mt-1 h-4 w-4 flex-none text-emerald-600" /><span>{item}</span></li>)}
          </ul>
        </article>
      </section>

      <section id="change-plan" className="scroll-mt-24 rounded-[30px] border border-slate-200 bg-[#F8FAFC] p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Plans</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Choose what your factory needs next</h2><p className="mt-2 text-sm leading-6 text-slate-600">Selecting another plan opens a server-owned change preview before anything is changed.</p></div>
          <div className="inline-flex rounded-2xl bg-white p-1 shadow-sm" role="group" aria-label="Plan billing cycle">
            <button type="button" aria-pressed={cycle === "MONTHLY"} onClick={() => setCycle("MONTHLY")} className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${cycle === "MONTHLY" ? "bg-slate-950 text-white" : "text-slate-600"}`}>Monthly</button>
            <button type="button" aria-pressed={cycle === "YEARLY"} onClick={() => setCycle("YEARLY")} className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${cycle === "YEARLY" ? "bg-slate-950 text-white" : "text-slate-600"}`}>Annual{bestAnnualSaving > 0 ? ` · Save up to ${bestAnnualSaving}%` : ""}</button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const current = plan.id === subscription.plan.id;
            const price = plan.prices.find((item) => item.billingCycle === (plan.code === "FREE" ? "MONTHLY" : cycle)) ?? plan.prices[0];
            const targetCycle = price?.billingCycle === "MONTHLY" ? "MONTHLY" : "YEARLY";
            return (
              <article key={plan.id} className={`relative flex min-h-[300px] flex-col rounded-[25px] border bg-white p-5 ${current ? "border-emerald-300 ring-2 ring-emerald-100" : plan.isRecommended ? "border-orange-300" : "border-slate-200"}`}>
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-700">{plan.name}</p><h3 className="mt-2 text-lg font-bold text-slate-950">{planLabel(plan.code)}</h3></div>{current ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">Current</span> : plan.isRecommended ? <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-700">Popular</span> : null}</div>
                <div className="mt-5">{plan.code === "FREE" ? <><p className="text-3xl font-bold text-slate-950">₹0</p><p className="mt-1 text-xs font-semibold text-emerald-700">No card required</p></> : price ? <><p className="text-3xl font-bold tracking-tight text-slate-950">{formatMoney(price.amount, price.currency)}</p><p className="mt-1 text-xs text-slate-500">{price.billingCycle === "YEARLY" ? "per year · billed annually" : "per month"}</p></> : <p className="text-xl font-bold text-slate-950">Contact sales</p>}</div>
                <div className="mt-5 grid grid-cols-2 gap-2 text-xs text-slate-600"><span className="rounded-xl bg-slate-50 px-3 py-2">Plants <strong className="text-slate-900">{plan.maxPlants ?? "Flexible"}</strong></span><span className="rounded-xl bg-slate-50 px-3 py-2">Users <strong className="text-slate-900">{plan.maxUsers ?? "Flexible"}</strong></span></div>
                <div className="mt-auto pt-5">{current ? <button disabled className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-slate-100 text-sm font-semibold text-slate-500">Current Plan</button> : plan.code === "ENTERPRISE" || !price ? <Link href="/contact?intent=enterprise" className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-slate-950 px-4 text-sm font-semibold text-white">Talk to Sales</Link> : <Link href={`/dashboard/subscription/change?plan=${encodeURIComponent(plan.code)}&cycle=${targetCycle}`} className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-[#E9500E] px-4 text-sm font-semibold text-white">Review Change<ArrowRight className="ml-2 h-4 w-4" /></Link>}</div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="history" className="scroll-mt-24 space-y-5">
        <div><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Billing history</p><h2 className="mt-2 text-2xl font-bold text-slate-950">Invoices & payments</h2><p className="mt-2 text-sm text-slate-600">Tax/subscription invoices and payment receipts are separate documents and remain available to the account owner.</p></div>

        <article className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_55px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6"><div className="flex items-center gap-3"><FileText className="h-5 w-5 text-orange-700" /><h3 className="font-bold text-slate-950">Subscription invoices</h3></div><span className="text-xs font-semibold text-slate-500">{invoices.length} record{invoices.length === 1 ? "" : "s"}</span></div>
          {invoices.length ? <div className="divide-y divide-slate-100">{invoices.map((invoice) => <div key={invoice.id} className="grid gap-4 px-5 py-4 sm:px-6 lg:grid-cols-[1.3fr_1fr_1fr_auto] lg:items-center"><div><p className="font-semibold text-slate-950">{invoice.invoiceNumber}</p><p className="mt-1 text-xs text-slate-500">{formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}</p></div><div><p className="text-xs text-slate-500">Total</p><p className="mt-1 font-semibold text-slate-900">{formatMoney(invoice.totalAmount, invoice.currency)}</p></div><div><StatusChip value={invoice.status} /></div><button type="button" onClick={() => void download("invoice", invoice.id, `${safeFile(invoice.invoiceNumber)}.pdf`)} disabled={downloading === `invoice:${invoice.id}`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-60">{downloading === `invoice:${invoice.id}` ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}Invoice</button></div>)}</div> : <EmptyHistory icon={<FileText className="h-5 w-5" />} text="No subscription invoices yet. FREE accounts do not generate payment invoices." />}
        </article>

        <article className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_55px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6"><div className="flex items-center gap-3"><ReceiptText className="h-5 w-5 text-orange-700" /><h3 className="font-bold text-slate-950">Payments & receipts</h3></div><span className="text-xs font-semibold text-slate-500">{payments.length} record{payments.length === 1 ? "" : "s"}</span></div>
          {payments.length ? <div className="divide-y divide-slate-100">{payments.map((payment) => <div key={payment.id} className="grid gap-4 px-5 py-4 sm:px-6 lg:grid-cols-[1.25fr_1fr_1fr_auto] lg:items-center"><div><p className="font-semibold text-slate-950">{payment.paymentNumber}</p><p className="mt-1 text-xs text-slate-500">{formatDate(payment.paidAt ?? payment.createdAt)} · {humanize(payment.paymentMethod ?? payment.provider)}</p></div><div><p className="text-xs text-slate-500">Amount</p><p className="mt-1 font-semibold text-slate-900">{formatMoney(payment.amount, payment.currency)}</p></div><div><StatusChip value={payment.status} /></div>{payment.receiptId ? <button type="button" onClick={() => void download("receipt", payment.receiptId!, `${safeFile(payment.receiptNumber ?? payment.paymentNumber)}-receipt.pdf`)} disabled={downloading === `receipt:${payment.receiptId}`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-60">{downloading === `receipt:${payment.receiptId}` ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}Receipt</button> : <span className="text-xs text-slate-400">No receipt</span>}</div>)}</div> : <EmptyHistory icon={<ReceiptText className="h-5 w-5" />} text="No subscription payments yet." />}
        </article>
      </section>

      <div className="rounded-[24px] border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-600"><div className="flex gap-3"><Sparkles className="mt-0.5 h-5 w-5 flex-none text-orange-700" /><p><strong className="text-slate-950">Need help choosing?</strong> You can still <Link className="font-semibold text-orange-700" href="/book-demo">book a free demo</Link>. Human assistance remains optional; standard FREE/paid purchase and supported plan changes are designed to stay self-serve.</p></div></div>
    </div>
  );
}

function BillingSkeleton() { return <div className="mx-auto max-w-[1180px] space-y-6"><div className="h-20 animate-pulse rounded-2xl bg-slate-200" /><div className="h-72 animate-pulse rounded-[32px] bg-slate-200" /><div className="grid gap-5 lg:grid-cols-2"><div className="h-72 animate-pulse rounded-[28px] bg-slate-200" /><div className="h-72 animate-pulse rounded-[28px] bg-slate-200" /></div><div className="h-96 animate-pulse rounded-[30px] bg-slate-200" /></div>; }
function Metric({ icon, label, value, dark = false }: { icon: React.ReactNode; label: string; value: string | number; dark?: boolean }) { return <div className={`rounded-2xl border p-4 ${dark ? "border-white/10 bg-white/5" : "border-slate-200 bg-white"}`}><div className={`flex items-center gap-2 text-xs ${dark ? "text-slate-300" : "text-slate-500"}`}>{icon}{label}</div><p className={`mt-2 text-sm font-bold ${dark ? "text-white" : "text-slate-950"}`}>{value}</p></div>; }
function Detail({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</p></div>; }
function EmptyHistory({ icon, text }: { icon: React.ReactNode; text: string }) { return <div className="flex items-center gap-3 px-5 py-8 text-sm text-slate-500 sm:px-6"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">{icon}</span><span>{text}</span></div>; }
function StatusChip({ value }: { value: string }) { const style = value === "PAID" || value === "CONFIRMED" || value === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : value.includes("DUE") || value.includes("PENDING") ? "bg-amber-100 text-amber-800" : value === "FAILED" || value === "CANCELLED" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700"; return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${style}`}>{humanize(value)}</span>; }
function statusStyle(value: string) { if (value === "ACTIVE" || value === "FREE") return "bg-emerald-400/15 text-emerald-200"; if (value.includes("DUE") || value.includes("GRACE")) return "bg-amber-400/15 text-amber-200"; if (value === "SUSPENDED" || value === "CANCELLED" || value === "EXPIRED") return "bg-red-400/15 text-red-200"; return "bg-white/10 text-slate-200"; }
function planLabel(code: string) { switch (code) { case "FREE": return "Start with core BrickOps"; case "PLANT": return "Complete daily operations"; case "PRO": return "Advanced reporting & automation"; case "MULTI_PLANT": return "Multi-plant growth"; case "ENTERPRISE": return "Custom scale & support"; default: return "BrickOps subscription plan"; } }
function formatDate(value: string | null) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
function formatMoney(amount: number, currency: string) { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); }
function humanize(value: string) { return value.replace(/[_-]+/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase()); }
function safeFile(value: string) { return value.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "billing-document"; }
