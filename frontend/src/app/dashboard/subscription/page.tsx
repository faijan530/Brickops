"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, CreditCard, Download, FileText, Loader2, ReceiptText, RefreshCw, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  cancelScheduledPlanChange,
  confirmPaymentRecovery,
  downloadBillingInvoicePdf,
  downloadBillingReceiptPdf,
  getBillingAccount,
  getMySubscription,
  getPublicPlans,
  listBillingInvoices,
  listBillingPayments,
  reconcilePaymentRecovery,
  scheduleCancellationToFree,
  startPaymentRecovery,
  type BillingAccount,
  type BillingInvoice,
  type BillingPayment,
  type TenantSubscriptionView
} from "@/modules/subscription/api";
import { getErrorMessage } from "@/utils/error";

type Cycle = "MONTHLY" | "YEARLY";
type PublicPrice = { priceVersionId: string; billingCycle: string; amount: number; currency: string; version: number; taxBehavior: string };
type PublicPlan = { id: string; code: string; name: string; maxPlants: number | null; maxUsers: number | null; features: Record<string, boolean>; sortOrder: number; isRecommended: boolean; ctaMode: string; annualSavingPercent: number; prices: PublicPrice[] };
type LoadedData = { subscription: TenantSubscriptionView; billingAccount: BillingAccount; invoices: BillingInvoice[]; payments: BillingPayment[]; plans: PublicPlan[] };
type RecoverySuccess = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };

export default function SubscriptionPage() {
  const [data, setData] = useState<LoadedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cycle, setCycle] = useState<Cycle>("YEARLY");
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const [subscription, billingAccount, invoices, payments, plans] = await Promise.all([getMySubscription(), getBillingAccount(), listBillingInvoices(), listBillingPayments(), getPublicPlans()]);
      setData({ subscription, billingAccount, invoices, payments, plans: (plans as PublicPlan[]).filter((plan) => plan.code !== "LEGACY").sort((a, b) => a.sortOrder - b.sortOrder) });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load Subscription & Billing."));
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);
  const bestAnnualSaving = useMemo(() => Math.max(0, ...(data?.plans ?? []).map((plan) => plan.annualSavingPercent ?? 0)), [data?.plans]);

  const download = async (kind: "invoice" | "receipt", id: string, fileName: string) => {
    try {
      setBusy(`${kind}:${id}`);
      const blob = kind === "invoice" ? await downloadBillingInvoicePdf(id) : await downloadBillingReceiptPdf(id);
      const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = fileName; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    } catch (err) { setError(getErrorMessage(err, `Unable to download ${kind}.`)); }
    finally { setBusy(null); }
  };

  const undoScheduledChange = async () => {
    if (!window.confirm("Keep your current plan and cancel the scheduled plan change?")) return;
    try { setBusy("undo-change"); setError(null); await cancelScheduledPlanChange(); await load(); }
    catch (err) { setError(getErrorMessage(err, "Unable to cancel the scheduled plan change.")); }
    finally { setBusy(null); }
  };

  const cancelToFree = async () => {
    const periodEnd = data?.subscription.currentPeriodEnd;
    if (!window.confirm(`Cancel paid renewal? Your current paid plan will stay active${periodEnd ? ` until ${formatDate(periodEnd)}` : " until the current period ends"}, then BrickOps will continue on FREE. This does not delete your business data.`)) return;
    try { setBusy("cancel-to-free"); setError(null); await scheduleCancellationToFree(`cancel-${crypto.randomUUID()}`); await load(); }
    catch (err) { setError(getErrorMessage(err, "Unable to schedule cancellation.")); }
    finally { setBusy(null); }
  };

  const checkPaymentStatus = async () => {
    try { setBusy("reconcile-payment"); setError(null); setNotice(null); await reconcilePaymentRecovery(); await load(); setNotice("Payment status checked against the payment provider."); }
    catch (err) { setError(getErrorMessage(err, "Unable to refresh payment status.")); }
    finally { setBusy(null); }
  };

  const fixPayment = async () => {
    try {
      setBusy("payment-recovery"); setError(null); setNotice(null);
      const recovery = await startPaymentRecovery(`recovery-${crypto.randomUUID()}`);
      if (recovery.checkout.mode === "HOSTED_PAGE") {
        if (!recovery.checkout.hostedUrl) throw new Error("Secure recovery link is unavailable");
        window.location.assign(recovery.checkout.hostedUrl);
        return;
      }
      if (recovery.checkout.provider === "stub") {
        await confirmPaymentRecovery({ providerSubscriptionId: recovery.checkout.providerSubscriptionId, providerPaymentId: `pay_stub_recovery_${crypto.randomUUID().replace(/-/g, "")}`, providerSignature: "stub-valid-signature" });
        await load(); setNotice("Payment recovery was verified and billing status refreshed."); return;
      }
      await loadRazorpay();
      const Razorpay = (window as any).Razorpay;
      if (!Razorpay) throw new Error("Secure payment checkout failed to load");
      const instance = new Razorpay({
        key: recovery.checkout.publicKey,
        subscription_id: recovery.checkout.providerSubscriptionId,
        subscription_card_change: recovery.checkout.subscriptionCardChange,
        name: "BrickOps by JASIQ Labs",
        description: "Fix subscription payment method",
        handler: async (response: RecoverySuccess) => {
          try {
            setBusy("payment-recovery-confirm");
            await confirmPaymentRecovery({ providerSubscriptionId: response.razorpay_subscription_id, providerPaymentId: response.razorpay_payment_id, providerSignature: response.razorpay_signature });
            await load(); setNotice("Payment recovery was verified. Your subscription status has been refreshed.");
          } catch (err) { setError(getErrorMessage(err, "Payment method was submitted, but recovery is still being reconciled. Do not pay again.")); }
          finally { setBusy(null); }
        },
        modal: { ondismiss: () => setNotice("Payment recovery was closed. No subscription change was made.") },
        theme: { color: "#E9500E" }
      });
      instance.open();
    } catch (err) { setError(getErrorMessage(err, "Unable to start secure payment recovery.")); }
    finally { if (busy !== "payment-recovery-confirm") setBusy(null); }
  };

  if (loading) return <BillingSkeleton />;
  if (!data) return <div className="mx-auto max-w-3xl rounded-[28px] border border-red-200 bg-white p-7 shadow-sm"><p className="text-sm font-bold uppercase tracking-[0.16em] text-red-700">Subscription & Billing</p><h1 className="mt-2 text-2xl font-bold text-slate-950">We could not load your billing workspace</h1><p className="mt-3 text-sm leading-6 text-slate-600">{error ?? "Please retry. Your current subscription has not been changed."}</p><button type="button" onClick={() => void load()} className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-slate-950 px-5 text-sm font-semibold text-white"><RefreshCw className="mr-2 h-4 w-4" />Retry</button></div>;

  const { subscription, billingAccount, invoices, payments, plans } = data;
  const isFree = subscription.plan.code === "FREE";
  const pending = subscription.pendingChange;
  const planChangePending = pending && (pending.changeType === "UPGRADE" || pending.changeType === "DOWNGRADE");
  const cancelPending = pending?.changeType === "TO_FREE" || subscription.cancelAtPeriodEnd;
  const recoveryRequired = subscription.paymentRecoveryRequired;

  return <div className="mx-auto max-w-[1180px] space-y-7 pb-12">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Subscription & Billing</p><h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl">Plan, payments and documents in one place</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Change plans safely, recover failed payments, and keep every subscription invoice and receipt accessible.</p></div><button type="button" onClick={() => void load()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw className="mr-2 h-4 w-4" />Refresh</button></header>
    {error ? <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div> : null}
    {notice ? <div role="status" className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">{notice}</div> : null}

    {recoveryRequired ? <section className="rounded-[28px] border border-red-200 bg-[linear-gradient(135deg,#fff7ed_0%,#fff_55%,#fef2f2_100%)] p-5 sm:p-6"><div className="flex flex-col justify-between gap-5 md:flex-row md:items-center"><div className="flex items-start gap-3"><div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-red-100 text-red-700"><CreditCard className="h-5 w-5" /></div><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-red-700">Payment needs attention</p><h2 className="mt-1 text-xl font-bold text-slate-950">Your recurring payment needs to be fixed</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Provider status: <strong>{humanize(subscription.billingProvider?.status ?? "pending")}</strong>. BrickOps will not restore paid access merely from a browser success screen; payment evidence is reconciled server-side first.</p></div></div><div className="flex flex-col gap-2 sm:flex-row"><button type="button" disabled={busy === "payment-recovery" || busy === "payment-recovery-confirm"} onClick={() => void fixPayment()} className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-60">{busy?.startsWith("payment-recovery") ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}Fix payment securely</button><button type="button" disabled={busy === "reconcile-payment"} onClick={() => void checkPaymentStatus()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-60">{busy === "reconcile-payment" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Check status</button></div></div></section> : null}

    {pending ? <section className={`rounded-[26px] border p-5 sm:p-6 ${pending.changeType === "TO_FREE" ? "border-amber-200 bg-amber-50" : "border-blue-200 bg-blue-50"}`}><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div className="flex items-start gap-3"><div className={`mt-0.5 flex h-10 w-10 flex-none items-center justify-center rounded-2xl ${pending.changeType === "TO_FREE" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}><CalendarDays className="h-5 w-5" /></div><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-600">Scheduled subscription change</p><h2 className="mt-1 text-lg font-bold text-slate-950">{pending.changeType === "TO_FREE" ? `Paid access → ${pending.targetPlan.name}` : `${subscription.plan.name} → ${pending.targetPlan.name}`}</h2><p className="mt-1 text-sm leading-6 text-slate-600">Your current plan stays active until {formatDate(pending.effectiveAt)}. BrickOps changes entitlements only after provider reconciliation.</p></div></div>{planChangePending ? <button type="button" disabled={busy === "undo-change"} onClick={() => void undoScheduledChange()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 disabled:opacity-60">{busy === "undo-change" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}Keep current plan</button> : null}</div></section> : null}

    <section className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_90%_0%,rgba(233,80,14,0.18),transparent_34%),linear-gradient(135deg,#0F1B33_0%,#172643_100%)] p-6 text-white shadow-[0_26px_80px_rgba(15,27,51,0.18)] sm:p-8"><div className="grid gap-7 lg:grid-cols-[1.25fr_0.75fr] lg:items-end"><div><div className="flex flex-wrap gap-2"><span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-slate-200">Current plan</span><span className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-200">{subscription.effectiveStatus.replace(/_/g, " ")}</span>{isFree ? <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white">No card required</span> : null}</div><h2 className="mt-5 text-4xl font-bold tracking-[-0.04em]">{subscription.plan.name}</h2><p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">{isFree ? "Keep using core BrickOps without a payment method. Upgrade when your factory needs more capability." : recoveryRequired ? "Your paid subscription needs payment recovery. Existing business data remains safe while provider state is reconciled." : cancelPending ? "Paid renewal is cancelled. Your paid access remains active through the current period, then BrickOps continues on FREE." : "Paid access is driven by server-verified provider state. A browser success screen alone never changes entitlements."}</p><div className="mt-6 flex flex-wrap gap-3">{!pending && !recoveryRequired ? <a href="#plans" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white">{isFree ? "Upgrade Plan" : "Change Plan"}<ArrowRight className="ml-2 h-4 w-4" /></a> : null}<a href="#history" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white">Billing History</a></div></div><div className="grid grid-cols-2 gap-3"><Metric label="Period ends" value={formatDate(subscription.currentPeriodEnd)} /><Metric label="Plant limit" value={String(subscription.plan.maxPlants ?? "Flexible")} /><Metric label="Billing" value={isFree ? "Free" : humanize(subscription.plan.billingCycle)} /><Metric label="Provider" value={subscription.billingProvider ? humanize(subscription.billingProvider.status) : isFree ? "Not needed" : "—"} /></div></div></section>

    <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]"><article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_55px_rgba(15,23,42,0.05)]"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Billing identity</p><h2 className="mt-2 text-xl font-bold text-slate-950">Invoice details</h2></div><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-orange-700"><FileText className="h-5 w-5" /></div></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><Detail label="Billing name" value={billingAccount.billingName} /><Detail label="Mobile" value={billingAccount.billingMobile} /><Detail label="Billing email" value={billingAccount.billingEmail ?? "Not provided"} /><Detail label="GSTIN" value={billingAccount.gstin ?? "Not provided"} /><Detail label="State" value={billingAccount.state ?? "Not provided"} /><Detail label="Postal code" value={billingAccount.postalCode ?? "Not provided"} /></div><p className="mt-5 text-xs leading-5 text-slate-500">Future billing-detail changes do not rewrite historical invoice or receipt snapshots.</p></article><article className="rounded-[28px] border border-emerald-200 bg-[linear-gradient(145deg,#ecfdf5_0%,#ffffff_80%)] p-6"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><ShieldCheck className="h-5 w-5" /></div><h2 className="mt-5 text-xl font-bold text-slate-950">Safe by default</h2><ul className="mt-5 space-y-3 text-sm leading-6 text-slate-600">{["Server-owned prices and tax totals", "Provider-verified activation and recovery", "No second paid subscription for in-place changes", "Cycle-end plan changes avoid surprise proration", "Immutable invoice and receipt snapshots"].map((item) => <li key={item} className="flex gap-2.5"><CheckCircle2 className="mt-1 h-4 w-4 flex-none text-emerald-600" /><span>{item}</span></li>)}</ul></article></section>

    <section id="plans" className="scroll-mt-24 rounded-[30px] border border-slate-200 bg-[#F8FAFC] p-5 sm:p-7"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Plans</p><h2 className="mt-2 text-2xl font-bold text-slate-950">Choose what your factory needs next</h2><p className="mt-2 text-sm leading-6 text-slate-600">Paid-to-paid changes are reviewed first and scheduled at the cycle boundary where the mandate supports it.</p></div><div className="inline-flex rounded-2xl bg-white p-1 shadow-sm" role="group" aria-label="Plan billing cycle"><button type="button" aria-pressed={cycle === "MONTHLY"} onClick={() => setCycle("MONTHLY")} className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${cycle === "MONTHLY" ? "bg-slate-950 text-white" : "text-slate-600"}`}>Monthly</button><button type="button" aria-pressed={cycle === "YEARLY"} onClick={() => setCycle("YEARLY")} className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${cycle === "YEARLY" ? "bg-slate-950 text-white" : "text-slate-600"}`}>Annual{bestAnnualSaving > 0 ? ` · Save up to ${bestAnnualSaving}%` : ""}</button></div></div><div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{plans.map((plan) => { const current = plan.id === subscription.plan.id; const price = plan.prices.find((item) => item.billingCycle === (plan.code === "FREE" ? "MONTHLY" : cycle)) ?? plan.prices[0]; const targetCycle = price?.billingCycle === "MONTHLY" ? "MONTHLY" : "YEARLY"; const unavailable = Boolean(pending) || recoveryRequired || current || !price; return <article key={plan.id} className={`flex min-h-[285px] flex-col rounded-[25px] border bg-white p-5 ${current ? "border-emerald-300 ring-2 ring-emerald-100" : plan.isRecommended ? "border-orange-300" : "border-slate-200"}`}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-700">{plan.name}</p><h3 className="mt-2 text-lg font-bold text-slate-950">{planLabel(plan.code)}</h3></div>{current ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">Current</span> : plan.isRecommended ? <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-700">Popular</span> : null}</div><div className="mt-5">{plan.code === "FREE" ? <><p className="text-3xl font-bold text-slate-950">₹0</p><p className="mt-1 text-xs font-semibold text-emerald-700">No card required</p></> : price ? <><p className="text-3xl font-bold tracking-tight text-slate-950">{formatMoney(price.amount, price.currency)}</p><p className="mt-1 text-xs text-slate-500">{price.billingCycle === "YEARLY" ? "per year · billed annually" : "per month"}</p></> : <p className="text-xl font-bold text-slate-950">Contact sales</p>}</div><div className="mt-5 grid grid-cols-2 gap-2 text-xs text-slate-600"><span className="rounded-xl bg-slate-50 px-3 py-2">Plants <strong className="text-slate-900">{plan.maxPlants ?? "Flexible"}</strong></span><span className="rounded-xl bg-slate-50 px-3 py-2">Users <strong className="text-slate-900">{plan.maxUsers ?? "Flexible"}</strong></span></div><div className="mt-auto pt-5">{current ? <button disabled className="min-h-11 w-full rounded-2xl bg-emerald-50 text-sm font-semibold text-emerald-700">Current plan</button> : unavailable ? <button disabled className="min-h-11 w-full rounded-2xl bg-slate-100 text-sm font-semibold text-slate-400">{recoveryRequired ? "Fix payment first" : pending ? "Finish pending change first" : "Unavailable"}</button> : <Link href={`/dashboard/subscription/change?plan=${encodeURIComponent(plan.code)}&cycle=${targetCycle}`} className="inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-slate-950 px-4 text-sm font-semibold text-white">Review change<ArrowRight className="ml-2 h-4 w-4" /></Link>}</div></article>; })}</div></section>

    {!isFree ? <section className="rounded-[28px] border border-slate-200 bg-white p-6"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Renewal control</p><h2 className="mt-2 text-xl font-bold text-slate-950">{cancelPending ? "Paid renewal is already cancelled" : "Stop paid renewal and continue on FREE"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{cancelPending ? `Your paid plan stays active until ${formatDate(subscription.currentPeriodEnd)}. When the provider confirms cancellation, BrickOps automatically continues on FREE.` : "Cancellation is scheduled for the current period end. It does not delete business data."}</p></div>{!pending ? <button type="button" onClick={() => void cancelToFree()} disabled={busy === "cancel-to-free"} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 disabled:opacity-60">{busy === "cancel-to-free" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <TriangleAlert className="mr-2 h-4 w-4" />}Cancel paid renewal</button> : null}</div></section> : null}

    <section id="history" className="scroll-mt-24 space-y-5"><div><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">History</p><h2 className="mt-2 text-2xl font-bold text-slate-950">Invoices, payments and receipts</h2></div><div className="grid gap-5 lg:grid-cols-2"><HistoryCard title="Subscription invoices" icon={<FileText className="h-5 w-5" />} empty="No paid subscription invoices yet.">{invoices.slice(0, 8).map((invoice) => <HistoryRow key={invoice.id} title={invoice.invoiceNumber} subtitle={`${formatDate(invoice.issuedAt)} · ${invoice.status}`} amount={formatMoney(invoice.totalAmount, invoice.currency)} action={<button type="button" onClick={() => void download("invoice", invoice.id, `${invoice.invoiceNumber}.pdf`)} disabled={busy === `invoice:${invoice.id}`} className="inline-flex min-h-9 items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 disabled:opacity-60">{busy === `invoice:${invoice.id}` ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1.5 h-3.5 w-3.5" />}PDF</button>} />)}</HistoryCard><HistoryCard title="Payments & receipts" icon={<ReceiptText className="h-5 w-5" />} empty="No paid subscription payments yet.">{payments.slice(0, 8).map((payment) => <HistoryRow key={payment.id} title={payment.paymentNumber} subtitle={`${formatDate(payment.paidAt ?? payment.createdAt)} · ${payment.status}`} amount={formatMoney(payment.amount, payment.currency)} action={payment.receiptId ? <button type="button" onClick={() => void download("receipt", payment.receiptId!, `${payment.receiptNumber ?? "receipt"}.pdf`)} disabled={busy === `receipt:${payment.receiptId}`} className="inline-flex min-h-9 items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 disabled:opacity-60">{busy === `receipt:${payment.receiptId}` ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1.5 h-3.5 w-3.5" />}Receipt</button> : null} />)}</HistoryCard></div></section>
  </div>;
}

async function loadRazorpay() {
  if ((window as any).Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) { existing.addEventListener("load", () => resolve(), { once: true }); existing.addEventListener("error", () => reject(new Error("Razorpay failed to load")), { once: true }); return; }
    const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true; script.onload = () => resolve(); script.onerror = () => reject(new Error("Razorpay failed to load")); document.head.appendChild(script);
  });
}
function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-white">{value}</p></div>; }
function Detail({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-bold text-slate-900">{value}</p></div>; }
function HistoryCard({ title, icon, empty, children }: { title: string; icon: React.ReactNode; empty: string; children: React.ReactNode }) { const has = Array.isArray(children) ? children.length > 0 : Boolean(children); return <article className="rounded-[26px] border border-slate-200 bg-white p-5"><div className="flex items-center gap-2 text-slate-950">{icon}<h3 className="font-bold">{title}</h3></div><div className="mt-4 divide-y divide-slate-100">{has ? children : <p className="py-8 text-center text-sm text-slate-500">{empty}</p>}</div></article>; }
function HistoryRow({ title, subtitle, amount, action }: { title: string; subtitle: string; amount: string; action: React.ReactNode }) { return <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold text-slate-950">{title}</p><p className="mt-1 text-xs text-slate-500">{subtitle}</p></div><div className="flex items-center justify-between gap-3 sm:justify-end"><span className="text-sm font-bold text-slate-900">{amount}</span>{action}</div></div>; }
function BillingSkeleton() { return <div className="mx-auto max-w-[1180px] space-y-5"><div className="h-20 animate-pulse rounded-2xl bg-slate-200" /><div className="h-72 animate-pulse rounded-[32px] bg-slate-200" /><div className="grid gap-5 lg:grid-cols-2"><div className="h-64 animate-pulse rounded-[28px] bg-slate-200" /><div className="h-64 animate-pulse rounded-[28px] bg-slate-200" /></div></div>; }
function formatMoney(amount: number, currency: string) { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); }
function formatDate(value: string | null) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
function humanize(value: string) { return value.replace(/_/g, " ").toLowerCase().replace(/^./, (char) => char.toUpperCase()); }
function planLabel(code: string) { if (code === "FREE") return "Start and stay digital"; if (code === "PLANT") return "Complete single-plant operations"; if (code === "PRO") return "Deeper reporting and growth"; if (code === "MULTI_PLANT") return "Multi-plant operating control"; return "BrickOps plan"; }
