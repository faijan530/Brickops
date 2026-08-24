"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Check, CreditCard, Download, FileText, Loader2, ReceiptText, RefreshCw, RotateCcw, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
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
  scheduleCancellation,
  startPaymentRecovery,
  type BillingAccount,
  type BillingInvoice,
  type BillingPayment,
  type PublicSubscriptionPlan,
  type TenantSubscriptionView
} from "@/modules/subscription/api";
import { getErrorMessage } from "@/utils/error";

type Cycle = "MONTHLY" | "YEARLY";
type LoadedData = { subscription: TenantSubscriptionView; billingAccount: BillingAccount; invoices: BillingInvoice[]; payments: BillingPayment[]; plans: PublicSubscriptionPlan[] };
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
        plans: plans.filter((plan) => !["FREE", "LEGACY"].includes(plan.code)).sort((a, b) => a.sortOrder - b.sortOrder)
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
      setBusy(`${kind}:${id}`);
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
      setBusy(null);
    }
  };

  const undoScheduledChange = async () => {
    if (!window.confirm("Keep your current plan and cancel the scheduled plan change?")) return;
    try {
      setBusy("undo-change");
      setError(null);
      await cancelScheduledPlanChange();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to cancel the scheduled plan change."));
    } finally {
      setBusy(null);
    }
  };

  const cancelSubscription = async () => {
    const periodEnd = data?.subscription.currentPeriodEnd;
    if (!window.confirm(`Cancel paid renewal? Your current plan will stay active${periodEnd ? ` until ${formatDate(periodEnd)}` : " until the current paid period ends"}. After that, BrickOps access ends. Your plant data is not deleted by this cancellation.`)) return;
    try {
      setBusy("cancel-subscription");
      setError(null);
      await scheduleCancellation(`cancel-${crypto.randomUUID()}`);
      await load();
      setNotice("Cancellation is scheduled for the end of the current paid period.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to schedule cancellation."));
    } finally {
      setBusy(null);
    }
  };

  const checkPaymentStatus = async () => {
    try {
      setBusy("reconcile-payment");
      setError(null);
      setNotice(null);
      await reconcilePaymentRecovery();
      await load();
      setNotice("Payment status checked against the payment provider.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to refresh payment status."));
    } finally {
      setBusy(null);
    }
  };

  const fixPayment = async () => {
    try {
      setBusy("payment-recovery");
      setError(null);
      setNotice(null);
      const recovery = await startPaymentRecovery(`recovery-${crypto.randomUUID()}`);
      if (recovery.checkout.mode === "HOSTED_PAGE") {
        if (!recovery.checkout.hostedUrl) throw new Error("Secure recovery link is unavailable");
        window.location.assign(recovery.checkout.hostedUrl);
        return;
      }
      if (recovery.checkout.provider === "stub") {
        await confirmPaymentRecovery({
          providerSubscriptionId: recovery.checkout.providerSubscriptionId,
          providerPaymentId: `pay_stub_recovery_${crypto.randomUUID().replace(/-/g, "")}`,
          providerSignature: "stub-valid-signature"
        });
        await load();
        setNotice("Payment recovery was verified and billing status refreshed.");
        return;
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
            await confirmPaymentRecovery({
              providerSubscriptionId: response.razorpay_subscription_id,
              providerPaymentId: response.razorpay_payment_id,
              providerSignature: response.razorpay_signature
            });
            await load();
            setNotice("Payment recovery was verified. Your subscription status has been refreshed.");
          } catch (err) {
            setError(getErrorMessage(err, "Payment method was submitted, but recovery is still being reconciled. Do not pay again."));
          } finally {
            setBusy(null);
          }
        },
        modal: { ondismiss: () => setNotice("Payment recovery was closed. No subscription change was made.") },
        theme: { color: "#E9500E" }
      });
      instance.open();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to start secure payment recovery."));
    } finally {
      setBusy((current) => current === "payment-recovery-confirm" ? current : null);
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
  const isHistoricalFreeTransition = subscription.plan.code === "FREE" && subscription.effectiveStatus === "TRIAL";
  const isTrial = subscription.effectiveStatus === "TRIAL" && !isHistoricalFreeTransition;
  const isExpired = ["EXPIRED", "CANCELLED"].includes(subscription.effectiveStatus) || (subscription.plan.code === "FREE" && !isHistoricalFreeTransition);
  const recoveryRequired = subscription.paymentRecoveryRequired || ["PAST_DUE", "SUSPENDED"].includes(subscription.effectiveStatus);
  const pending = subscription.pendingChange;
  const planChangePending = pending && (pending.changeType === "UPGRADE" || pending.changeType === "DOWNGRADE");
  const cancellationPending = pending?.changeType === "CANCEL" || subscription.cancelAtPeriodEnd;
  const remainingDays = subscription.effectiveStatus === "TRIAL" && subscription.trialEndsAt ? Math.max(0, Math.ceil((new Date(subscription.trialEndsAt).getTime() - Date.now()) / 86_400_000)) : null;
  const currentPublicPlan = plans.find((plan) => plan.code === subscription.plan.code);

  return (
    <div className="mx-auto max-w-[1180px] space-y-7 pb-12">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Subscription & Billing</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl">Your plan, trial and billing in one place</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Trial access, paid activation, renewals and billing history are controlled by server-verified subscription state.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw className="mr-2 h-4 w-4" />Refresh</button>
      </header>

      {error ? <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div> : null}
      {notice ? <div role="status" className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">{notice}</div> : null}

      {isHistoricalFreeTransition ? (
        <section className="rounded-[30px] border border-emerald-200 bg-[linear-gradient(135deg,#ecfdf5_0%,#fff_55%,#fff7ed_100%)] p-6 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Sparkles className="h-5 w-5" /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">10-Day Transition Access</p>
                <h2 className="mt-1 text-xl font-bold text-slate-950">{remainingDays === 0 ? "Transition access ends today" : `${remainingDays} day${remainingDays === 1 ? "" : "s"} remaining`}</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Your previous BrickOps FREE account has temporary operational access until {formatDateTime(subscription.trialEndsAt)}. Continue working, review your records and export what you need. Your existing data is not changed by this transition.</p>
                <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-500">Choose a paid plan anytime to continue without interruption. This one-time transition does not reactivate the permanent FREE plan and does not reset when plans are viewed.</p>
              </div>
            </div>
            <a href="#plans" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800">Choose Paid Plan<ArrowRight className="ml-2 h-4 w-4" /></a>
          </div>
        </section>
      ) : null}

      {isExpired ? (
        <section className="overflow-hidden rounded-[30px] border border-orange-200 bg-[radial-gradient(circle_at_90%_10%,rgba(233,80,14,0.14),transparent_34%),linear-gradient(135deg,#fff7ed_0%,#fff_60%)] p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)] sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-[#D9470A]"><TriangleAlert className="h-6 w-6" /></div>
          <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.17em] text-[#D9470A]">Plan activation required</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-slate-950">{subscription.plan.code === "FREE" ? "Choose a paid BrickOps plan to continue" : `Your ${subscription.plan.name} ${subscription.trialStartedAt ? "trial" : "subscription"} has ended`}</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">{subscription.trialEndsAt ? `Your trial ended on ${formatDate(subscription.trialEndsAt)}. ` : ""}Your plant data is safe. Normal operational access stays blocked until a paid plan is activated.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {currentPublicPlan ? <Link href={`/checkout?plan=${encodeURIComponent(currentPublicPlan.code)}&cycle=${cycle}`} className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-bold text-white hover:bg-orange-700">Activate {currentPublicPlan.name}<ArrowRight className="ml-2 h-4 w-4" /></Link> : null}
            <a href="#plans" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50">Compare Plans</a>
            <Link href="/contact?intent=subscription" className="inline-flex min-h-12 items-center justify-center rounded-2xl px-5 text-sm font-semibold text-slate-600 hover:bg-white/70">Talk to BrickOps</Link>
          </div>
        </section>
      ) : null}

      {isTrial ? (
        <section className="rounded-[30px] border border-emerald-200 bg-[linear-gradient(135deg,#ecfdf5_0%,#fff_55%,#fff7ed_100%)] p-6 shadow-sm sm:p-7">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Sparkles className="h-5 w-5" /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">{subscription.plan.name} trial active</p>
                <h2 className="mt-1 text-xl font-bold text-slate-950">{remainingDays === 0 ? "Trial ends today" : `${remainingDays} day${remainingDays === 1 ? "" : "s"} remaining`}</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Trial started {formatDate(subscription.trialStartedAt)} and ends exactly on {formatDateTime(subscription.trialEndsAt)}. Changing plan configuration later does not change this stored trial end date.</p>
              </div>
            </div>
            <Link href={`/checkout?plan=${encodeURIComponent(subscription.plan.code)}&cycle=${cycle}`} className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-emerald-700 px-5 text-sm font-bold text-white hover:bg-emerald-800">Activate {subscription.plan.name}<ArrowRight className="ml-2 h-4 w-4" /></Link>
          </div>
        </section>
      ) : null}

      {recoveryRequired ? (
        <section className="rounded-[28px] border border-red-200 bg-[linear-gradient(135deg,#fff7ed_0%,#fff_55%,#fef2f2_100%)] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-red-100 text-red-700"><CreditCard className="h-5 w-5" /></div>
              <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-red-700">Payment needs attention</p><h2 className="mt-1 text-xl font-bold text-slate-950">Your recurring payment needs to be fixed</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">BrickOps restores paid access only after payment evidence is verified server-side.</p></div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" disabled={busy === "payment-recovery" || busy === "payment-recovery-confirm"} onClick={() => void fixPayment()} className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-60">{busy?.startsWith("payment-recovery") ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}Fix payment securely</button>
              <button type="button" disabled={busy === "reconcile-payment"} onClick={() => void checkPaymentStatus()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-60">{busy === "reconcile-payment" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Check status</button>
            </div>
          </div>
        </section>
      ) : null}

      {pending ? (
        <section className={`rounded-[26px] border p-5 sm:p-6 ${pending.changeType === "CANCEL" ? "border-amber-200 bg-amber-50" : "border-blue-200 bg-blue-50"}`}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 flex h-10 w-10 flex-none items-center justify-center rounded-2xl ${pending.changeType === "CANCEL" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}><CalendarDays className="h-5 w-5" /></div>
              <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-600">Scheduled subscription change</p><h2 className="mt-1 text-lg font-bold text-slate-950">{pending.changeType === "CANCEL" ? "Subscription cancellation" : `${subscription.plan.name} → ${pending.targetPlan.name}`}</h2><p className="mt-1 text-sm leading-6 text-slate-600">Your current paid access stays active until {formatDate(pending.effectiveAt)}. {pending.changeType === "CANCEL" ? "After that, access ends; there is no FREE fallback." : "BrickOps changes plan entitlements only after provider reconciliation."}</p></div>
            </div>
            {planChangePending ? <button type="button" disabled={busy === "undo-change"} onClick={() => void undoScheduledChange()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 disabled:opacity-60">{busy === "undo-change" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}Keep current plan</button> : null}
          </div>
        </section>
      ) : null}

      <section className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_90%_0%,rgba(233,80,14,0.18),transparent_34%),linear-gradient(135deg,#0F1B33_0%,#172643_100%)] p-6 text-white shadow-[0_26px_80px_rgba(15,27,51,0.18)] sm:p-8">
        <div className="grid gap-7 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
          <div>
            <div className="flex flex-wrap gap-2"><span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-slate-200">Current plan</span><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${isHistoricalFreeTransition || isTrial ? "bg-emerald-400/15 text-emerald-200" : isExpired ? "bg-amber-400/15 text-amber-100" : "bg-blue-400/15 text-blue-100"}`}>{isHistoricalFreeTransition ? "Transition Access" : humanize(subscription.effectiveStatus)}</span></div>
            <h2 className="mt-5 text-4xl font-bold tracking-[-0.04em]">{subscription.plan.name}</h2>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300">{isHistoricalFreeTransition ? "Your historical FREE account has temporary operational access only until the stored transition end time. Your data stays unchanged while you choose a paid plan." : isTrial ? "You have the selected plan's entitlements only until the stored trial end time. Activate a paid subscription any time." : isExpired ? "Operational access is blocked. Your data remains preserved while you choose and activate a paid plan." : cancellationPending ? "Renewal is cancelled. Current paid access continues only through the existing paid period." : "Paid access is driven by server-verified provider state. Browser success alone never changes entitlements."}</p>
            <div className="mt-6 flex flex-wrap gap-3"><a href="#plans" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white">{isHistoricalFreeTransition ? "Choose Paid Plan" : isExpired ? "Choose Plan" : isTrial ? "Activate or Compare" : "Change Plan"}<ArrowRight className="ml-2 h-4 w-4" /></a><a href="#history" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white">Billing History</a></div>
          </div>
          <div className="grid grid-cols-2 gap-3"><Metric label={isHistoricalFreeTransition ? "Transition ends" : "Trial ends"} value={formatDate(subscription.trialEndsAt)} /><Metric label="Period ends" value={formatDate(subscription.currentPeriodEnd)} /><Metric label="Plant limit" value={String(subscription.plan.maxPlants ?? "Flexible")} /><Metric label="Provider" value={subscription.billingProvider ? humanize(subscription.billingProvider.status) : "Not linked"} /></div>
        </div>
      </section>

      <section id="plans" className="scroll-mt-28 rounded-[30px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-orange-700">Available plans</p><h2 className="mt-1 text-2xl font-bold text-slate-950">Choose what fits your plant</h2><p className="mt-2 text-sm leading-6 text-slate-600">{isHistoricalFreeTransition ? "Your one-time transition window is separate from the trial settings shown for eligible new tenants. Activating a paid plan ends the transition and starts paid access immediately." : "Trial days shown here are current settings for new trial grants. They do not change an already-started trial."}</p></div>
          <div className="inline-flex rounded-2xl bg-slate-100 p-1"><button type="button" onClick={() => setCycle("MONTHLY")} className={`min-h-10 rounded-xl px-4 text-sm font-bold ${cycle === "MONTHLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`}>Monthly</button><button type="button" onClick={() => setCycle("YEARLY")} className={`min-h-10 rounded-xl px-4 text-sm font-bold ${cycle === "YEARLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`}>Annual {bestAnnualSaving > 0 ? <span className="ml-1 text-emerald-700">-{bestAnnualSaving}%</span> : null}</button></div>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const price = plan.prices.find((item) => item.billingCycle === cycle) ?? plan.prices[0];
            const isCurrent = plan.code === subscription.plan.code && !isExpired && !isHistoricalFreeTransition;
            const trialCopy = plan.trialDays > 0 ? `${plan.trialDays}-day trial for eligible new tenants` : "No trial configured";
            const href = isExpired || isTrial || isHistoricalFreeTransition || subscription.plan.code === "FREE"
              ? `/checkout?plan=${encodeURIComponent(plan.code)}&cycle=${cycle}`
              : `/dashboard/subscription/change?plan=${encodeURIComponent(plan.code)}&cycle=${cycle}`;
            return (
              <article key={plan.id} className={`rounded-[26px] border p-5 ${plan.isRecommended ? "border-orange-300 bg-orange-50/30" : "border-slate-200"}`}>
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-700">{plan.name}</p><p className="mt-2 text-2xl font-bold text-slate-950">{price ? formatMoney(price.amount, price.currency) : "Custom"}</p><p className="mt-1 text-xs text-slate-500">{price ? (price.billingCycle === "YEARLY" ? "per year" : "per month") : "Talk to Sales"}</p></div>{plan.isRecommended ? <Sparkles className="h-5 w-5 text-orange-600" /> : null}</div>
                <div className="mt-4 rounded-2xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">{trialCopy}</div>
                <ul className="mt-4 space-y-2 text-sm text-slate-600">{plan.features.slice(0, 4).map((feature) => <li key={feature} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" /><span>{feature}</span></li>)}</ul>
                {isCurrent ? <div className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-slate-100 text-sm font-bold text-slate-500">Current plan</div> : plan.ctaMode === "TALK_TO_SALES" || !price ? <Link href="/contact?intent=enterprise" className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-slate-950 px-4 text-sm font-bold text-white">Talk to Sales</Link> : <Link href={href} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-[#E9500E] px-4 text-sm font-bold text-white">{isHistoricalFreeTransition || isExpired ? "Activate Plan" : isTrial ? "Activate / Switch" : "Change Plan"}<ArrowRight className="ml-2 h-4 w-4" /></Link>}
              </article>
            );
          })}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-emerald-700" /><div><h2 className="font-bold text-slate-950">Billing identity</h2><p className="text-xs text-slate-500">Used for future subscription billing documents</p></div></div><dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><Info label="Billing name" value={billingAccount.billingName} /><Info label="Mobile" value={billingAccount.billingMobile} /><Info label="Email" value={billingAccount.billingEmail ?? "Not provided"} /><Info label="GSTIN" value={billingAccount.gstin ?? "Not provided"} /></dl></div>
        <div className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center gap-3"><CalendarDays className="h-5 w-5 text-orange-700" /><div><h2 className="font-bold text-slate-950">Subscription lifecycle</h2><p className="text-xs text-slate-500">Stored and effective state are both visible</p></div></div><dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2"><Info label="Stored status" value={humanize(subscription.status)} /><Info label="Effective status" value={isHistoricalFreeTransition ? "Transition Access" : humanize(subscription.effectiveStatus)} /><Info label={isHistoricalFreeTransition ? "Transition start" : "Trial start"} value={formatDate(subscription.trialStartedAt)} /><Info label={isHistoricalFreeTransition ? "Transition end" : "Trial end"} value={formatDate(subscription.trialEndsAt)} /></dl></div>
      </section>

      {subscription.status === "ACTIVE" && subscription.currentPeriodEnd && !subscription.cancelAtPeriodEnd && !recoveryRequired ? (
        <section className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><h2 className="font-bold text-slate-950">Cancel subscription</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">Cancellation takes effect at the end of your current paid period. BrickOps does not downgrade you to a permanent FREE plan, and your data is not silently deleted.</p></div><button type="button" disabled={busy === "cancel-subscription"} onClick={() => void cancelSubscription()} className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 disabled:opacity-60">{busy === "cancel-subscription" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Cancel at period end</button></div></section>
      ) : null}

      <section id="history" className="scroll-mt-28 space-y-5">
        <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-orange-700">Billing history</p><h2 className="mt-1 text-2xl font-bold text-slate-950">Invoices and payments</h2></div>
        <div className="grid gap-5 lg:grid-cols-2">
          <HistoryCard title="Subscription invoices" icon={<FileText className="h-5 w-5" />} empty="No subscription invoices yet.">{invoices.map((invoice) => <div key={invoice.id} className="flex items-center justify-between gap-3 border-t border-slate-100 py-3 first:border-0"><div><p className="text-sm font-bold text-slate-900">{invoice.invoiceNumber}</p><p className="mt-1 text-xs text-slate-500">{formatDate(invoice.issuedAt)} · {humanize(invoice.status)} · {formatMoney(invoice.totalAmount, invoice.currency)}</p></div><button type="button" aria-label={`Download invoice ${invoice.invoiceNumber}`} disabled={busy === `invoice:${invoice.id}`} onClick={() => void download("invoice", invoice.id, `${invoice.invoiceNumber}.pdf`)} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50">{busy === `invoice:${invoice.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}</button></div>)}</HistoryCard>
          <HistoryCard title="Payments & receipts" icon={<ReceiptText className="h-5 w-5" />} empty="No subscription payments yet.">{payments.map((payment) => <div key={payment.id} className="flex items-center justify-between gap-3 border-t border-slate-100 py-3 first:border-0"><div><p className="text-sm font-bold text-slate-900">{payment.receiptNumber ?? payment.paymentNumber}</p><p className="mt-1 text-xs text-slate-500">{formatDate(payment.paidAt ?? payment.createdAt)} · {humanize(payment.status)} · {formatMoney(payment.amount, payment.currency)}</p></div>{payment.receiptId ? <button type="button" aria-label={`Download receipt ${payment.receiptNumber ?? payment.paymentNumber}`} disabled={busy === `receipt:${payment.receiptId}`} onClick={() => void download("receipt", payment.receiptId!, `${payment.receiptNumber ?? "payment-receipt"}.pdf`)} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-50">{busy === `receipt:${payment.receiptId}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}</button> : null}</div>)}</HistoryCard>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-white">{value}</p></div>; }
function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 font-semibold text-slate-900">{value}</dd></div>; }
function HistoryCard({ title, icon, empty, children }: { title: string; icon: React.ReactNode; empty: string; children: React.ReactNode }) { const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children); return <div className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-6"><div className="mb-3 flex items-center gap-2 text-slate-900">{icon}<h3 className="font-bold">{title}</h3></div>{hasChildren ? children : <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">{empty}</p>}</div>; }
function BillingSkeleton() { return <div className="mx-auto max-w-[1180px] space-y-6"><div className="h-20 animate-pulse rounded-3xl bg-slate-200" /><div className="h-[300px] animate-pulse rounded-[32px] bg-slate-200" /><div className="grid gap-5 md:grid-cols-2"><div className="h-[260px] animate-pulse rounded-[28px] bg-slate-200" /><div className="h-[260px] animate-pulse rounded-[28px] bg-slate-200" /></div></div>; }
function humanize(value: string) { return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase()); }
function formatMoney(amount: number, currency: string) { try { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); } catch { return `${currency} ${Math.round(amount).toLocaleString("en-IN")}`; } }
function formatDate(value: string | null) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
function formatDateTime(value: string | null) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
function loadRazorpay() {
  if (typeof window === "undefined") return Promise.reject(new Error("Secure payment checkout is unavailable"));
  if ((window as any).Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) { existing.addEventListener("load", () => resolve(), { once: true }); existing.addEventListener("error", () => reject(new Error("Unable to load secure payment checkout")), { once: true }); return; }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load secure payment checkout"));
    document.head.appendChild(script);
  });
}
