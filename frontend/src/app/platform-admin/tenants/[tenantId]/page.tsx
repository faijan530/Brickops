"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CreditCard,
  FileText,
  Landmark,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  WalletCards
} from "lucide-react";
import {
  getPlatformTenant,
  getSaasPlans,
  recordSubscriptionPayment,
  reverseSubscriptionPayment,
  subscriptionAction,
  type SaasPlan
} from "@/modules/platform-admin/api";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

const idem = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
const activeCycles = (plan: SaasPlan) => new Set(plan.prices.filter((price) => price.validTo === null).map((price) => price.billingCycle));
const isExceptionalPlanAmbiguous = (plan: SaasPlan) => activeCycles(plan).size > 1;
const isAssignablePaidPlan = (plan: SaasPlan) => !["FREE", "LEGACY"].includes(plan.code);

export default function PlatformTenantDetailPage() {
  const params = useParams<{ tenantId: string }>();
  const tenantId = params.tenantId;
  const admin = usePlatformAdminStore((state) => state.admin);
  const canMutate = admin?.role === "SUPER_ADMIN";

  const [tenant, setTenant] = useState<any>(null);
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [reason, setReason] = useState("Exceptional billing administration");
  const [trialDays, setTrialDays] = useState("7");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("UPI");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const [detail, availablePlans] = await Promise.all([
        getPlatformTenant(tenantId),
        getSaasPlans({ status: "ACTIVE" })
      ]);
      const assignablePlans = availablePlans.filter(isAssignablePaidPlan);
      setTenant(detail);
      setPlans(assignablePlans);
      setSelectedPlan((current) => {
        if (current && assignablePlans.some((plan) => plan.id === current)) return current;
        if (detail.subscription?.planId && assignablePlans.some((plan) => plan.id === detail.subscription.planId)) return detail.subscription.planId;
        return assignablePlans.find((plan) => !isExceptionalPlanAmbiguous(plan))?.id ?? "";
      });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load tenant."));
    }
  };

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tenantId]);

  const subscription = tenant?.subscription;
  const status = subscription?.status as string | undefined;
  const effectiveStatus = (subscription?.effectiveStatus as string | undefined) ?? status;
  const events = subscription?.events ?? [];
  const exceptionalPayments = subscription?.payments ?? [];
  const billing = tenant?.billing ?? {};
  const providerSubscriptions = billing.providerSubscriptions ?? [];
  const planChanges = billing.planChanges ?? [];
  const invoices = billing.invoices ?? [];
  const selfServePayments = billing.payments ?? [];
  const checkouts = billing.checkouts ?? [];
  const actionablePlans = useMemo(() => plans.filter(isAssignablePaidPlan), [plans]);
  const selectedActionPlan = useMemo(() => actionablePlans.find((plan) => plan.id === selectedPlan) ?? null, [actionablePlans, selectedPlan]);
  const selectedPlanAmbiguous = selectedActionPlan ? isExceptionalPlanAmbiguous(selectedActionPlan) : false;

  const run = async (action: "activate" | "renew" | "extend-trial" | "suspend" | "reactivate" | "cancel", extra: Record<string, unknown> = {}) => {
    setPending(true);
    setError(null);
    try {
      await subscriptionAction(tenantId, action, { reason, idempotencyKey: idem(action), ...extra });
      await load();
    } catch (err) {
      setError(getErrorMessage(err, `Unable to ${action.replace("-", " ")} subscription.`));
    } finally {
      setPending(false);
    }
  };

  const recordPayment = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await recordSubscriptionPayment(tenantId, {
        amount: Number(amount),
        currency: "INR",
        paymentMethod: method,
        paymentDate: new Date().toISOString(),
        providerReference: reference || undefined,
        receiptReference: reference || undefined,
        status: "CONFIRMED",
        notes: "Exceptional/offline payment evidence recorded from platform administration",
        idempotencyKey: idem("payment")
      });
      setAmount("");
      setReference("");
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to record exceptional subscription payment evidence."));
    } finally {
      setPending(false);
    }
  };

  const reverse = async (paymentId: string) => {
    setPending(true);
    setError(null);
    try {
      await reverseSubscriptionPayment(tenantId, paymentId, { reason, idempotencyKey: idem("payment-reversal") });
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to reverse payment evidence."));
    } finally {
      setPending(false);
    }
  };

  if (!tenant && !error) return <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />;
  if (!tenant) return <div className="rounded-xl bg-red-50 p-4 text-red-700">{error}</div>;

  const currentProvider = providerSubscriptions[0] ?? null;
  const openChange = planChanges.find((change: any) => ["PENDING", "PROVIDER_PENDING", "AWAITING_AUTH", "SCHEDULED"].includes(change.status)) ?? null;
  const providerMappingExpected = Boolean(
    subscription
    && !["FREE", "LEGACY"].includes(subscription.plan?.code)
    && ["ACTIVE", "PAST_DUE", "GRACE", "SUSPENDED"].includes(effectiveStatus ?? "")
  );

  return (
    <div className="space-y-7 pb-10">
      <div>
        <Link href="/platform-admin/tenants" className="text-sm font-semibold text-orange-700">← Back to tenants</Link>
        <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div><h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">{tenant.businessName}</h1><p className="mt-1 text-sm text-slate-500">{tenant.businessType ?? "Brick manufacturing"} · {tenant.gstin ?? "No tenant GSTIN"}</p></div>
          <div className="flex items-center gap-3"><span className="text-sm text-slate-500">{tenant._count.users} users · {tenant._count.plants} plants</span><button type="button" disabled={pending} onClick={() => void load()} className="inline-flex h-10 items-center rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-700"><RefreshCw className="mr-2 h-4 w-4" />Refresh</button></div>
        </div>
      </div>

      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-sm text-slate-500">Internal subscription</p><h2 className="text-xl font-bold text-slate-950">{subscription?.plan?.name ?? "Not configured"}</h2></div>
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-800">{effectiveStatus ?? "NONE"}</span>
          </div>
          {subscription ? <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-6"><Info label="Plan" value={subscription.plan?.code ?? "—"} /><Info label="Stored status" value={status ?? "—"} /><Info label="Effective status" value={effectiveStatus ?? "—"} /><Info label="Trial ends" value={date(subscription.trialEndsAt)} /><Info label="Period ends" value={date(subscription.currentPeriodEnd)} /><Info label="Cancel at period end" value={subscription.cancelAtPeriodEnd ? "Yes" : "No"} /></div> : null}

          {openChange ? <div className="mt-5 flex gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"><CalendarClock className="mt-0.5 h-5 w-5 flex-none" /><div><p className="font-semibold">{openChange.changeType.replaceAll("_", " ")} · {openChange.status}</p><p className="mt-1">{openChange.fromPlanName} → {openChange.toPlanName} · effective {date(openChange.effectiveAt ?? openChange.requestedEffectiveAt)}</p></div></div> : null}

          {canMutate ? (
            <div className="mt-5 border-t border-slate-100 pt-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><strong>Exceptional controls only.</strong> Normal checkout, renewal, plan change and cancellation are customer self-serve/provider-driven. Use these controls only for audited support/offline cases.</div>
              <label className="mt-4 block text-sm font-medium">Reason for exceptional admin change<input value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" /></label>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                <select value={selectedPlan} onChange={(e) => setSelectedPlan(e.target.value)} disabled={actionablePlans.length === 0} className="h-11 rounded-xl border border-slate-300 px-3 disabled:bg-slate-100 disabled:text-slate-400">
                  {actionablePlans.length === 0 ? <option value="">No assignable paid plan</option> : actionablePlans.map((plan) => {
                    const ambiguous = isExceptionalPlanAmbiguous(plan);
                    return <option key={plan.id} value={plan.id} disabled={ambiguous}>{plan.name} ({plan.code}){ambiguous ? " — use self-serve" : ""}</option>;
                  })}
                </select>
                <div className="flex flex-wrap gap-2">
                  {effectiveStatus !== "ACTIVE" && selectedPlan && !selectedPlanAmbiguous ? <Action label="Activate paid period" pending={pending} onClick={() => void run("activate", { planId: selectedPlan })} /> : null}
                  {["ACTIVE","PAST_DUE","GRACE"].includes(effectiveStatus ?? "") && !selectedPlanAmbiguous ? <Action label="Renew" pending={pending} onClick={() => void run("renew", { planId: selectedPlan || undefined })} /> : null}
                  {["TRIAL","ACTIVE","PAST_DUE","GRACE"].includes(effectiveStatus ?? "") ? <Action label="Suspend" pending={pending} tone="danger" onClick={() => void run("suspend")} /> : null}
                  {status === "SUSPENDED" ? <Action label="Reactivate" pending={pending} onClick={() => void run("reactivate")} /> : null}
                </div>
              </div>
              {selectedPlanAmbiguous ? <p className="mt-2 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">This plan has multiple active billing cycles. Use the customer self-serve checkout or plan-change flow so the exact monthly/yearly price and provider mandate are recorded correctly.</p> : null}
              {effectiveStatus === "TRIAL" ? <div className="mt-3 flex flex-wrap items-center gap-2"><input aria-label="Trial extension days" type="number" min="1" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} className="h-10 w-24 rounded-xl border border-slate-300 px-3" /><Action label="Extend trial" pending={pending} onClick={() => void run("extend-trial", { days: Number(trialDays) })} /><span className="text-xs text-slate-500">Extension is bounded by the server-configured maximum and audit logged.</span></div> : null}
              {status !== "CANCELLED" ? <button disabled={pending} onClick={() => void run("cancel", { atPeriodEnd: false })} className="mt-4 text-sm font-semibold text-red-700 disabled:opacity-50">Exceptional immediate cancellation</button> : null}
            </div>
          ) : <p className="mt-5 rounded-xl bg-blue-50 p-3 text-sm text-blue-700">Support Admin has read-only commercial oversight and cannot mutate billing state.</p>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><Building2 className="h-5 w-5 text-orange-600" /><h2 className="font-bold text-slate-950">Owner & support context</h2></div>
          <div className="mt-3 space-y-3">{tenant.users?.map((owner: any) => <div key={owner.id} className="rounded-xl bg-slate-50 p-3"><p className="font-semibold">{owner.fullName}</p><p className="text-sm text-slate-500">{owner.mobile} {owner.email ? `· ${owner.email}` : ""}</p></div>)}</div>
          <h3 className="mt-5 text-sm font-semibold text-slate-500">Plants</h3><div className="mt-2 space-y-2">{tenant.plants?.map((plant: any) => <div key={plant.id} className="flex justify-between text-sm"><span>{plant.name}</span><span className="text-slate-400">{plant.status}</span></div>)}</div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2"><WalletCards className="h-5 w-5 text-orange-600" /><h2 className="font-bold text-slate-950">Self-serve provider billing</h2></div>
        {currentProvider ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Info label="Provider" value={currentProvider.provider} />
            <Info label="Provider status" value={currentProvider.status} />
            <Info label="Payment method" value={currentProvider.paymentMethodFamily ?? "Unknown"} />
            <Info label="Provider subscription" value={currentProvider.providerSubscriptionId} mono />
            <Info label="Billing cycle" value={currentProvider.billingCycle ?? "—"} />
            <Info label="Price version" value={currentProvider.priceVersionId} mono />
            <Info label="Current start" value={date(currentProvider.currentStart)} />
            <Info label="Current end" value={date(currentProvider.currentEnd)} />
          </div>
        ) : <p className="mt-4 text-sm text-slate-500">No self-serve provider mandate is mapped. This is expected during a cardless trial, before first payment, or for exceptional/manual historical arrangements.</p>}
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <CommercialList title="Plan-change history" icon={<CalendarClock className="h-5 w-5" />} empty="No self-serve plan changes yet.">
          {planChanges.slice(0, 10).map((change: any) => <Row key={change.id} title={`${change.fromPlanName} → ${change.toPlanName}`} subtitle={`${change.changeType.replaceAll("_", " ")} · ${change.status} · ${date(change.effectiveAt ?? change.requestedEffectiveAt)}`} />)}
        </CommercialList>
        <CommercialList title="Checkout history" icon={<CreditCard className="h-5 w-5" />} empty="No self-serve checkout sessions yet.">
          {checkouts.slice(0, 10).map((checkout: any) => <Row key={checkout.id} title={`${checkout.planName} · ${money(checkout.totalDue, checkout.currency)}`} subtitle={`${checkout.status} · ${dateTime(checkout.createdAt)}${checkout.provider ? ` · ${checkout.provider}` : ""}`} />)}
        </CommercialList>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <CommercialList title="Self-serve invoices" icon={<FileText className="h-5 w-5" />} empty="No self-serve invoices yet.">
          {invoices.slice(0, 10).map((invoice: any) => <Row key={invoice.id} title={`${invoice.invoiceNumber} · ${money(invoice.totalAmount, invoice.currency)}`} subtitle={`${invoice.status} · issued ${date(invoice.issuedAt)} · tax ${money(invoice.totalTax, invoice.currency)}`} />)}
        </CommercialList>
        <CommercialList title="Provider payments & receipts" icon={<ReceiptText className="h-5 w-5" />} empty="No self-serve provider payments yet.">
          {selfServePayments.slice(0, 10).map((payment: any) => <Row key={payment.id} title={`${payment.paymentNumber} · ${money(payment.amount, payment.currency)}`} subtitle={`${payment.status} · ${payment.provider} · ${payment.paymentMethod ?? "method unknown"} · receipt ${payment.receiptNumber ?? "—"}`} />)}
        </CommercialList>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><Landmark className="h-5 w-5 text-slate-600" /><h2 className="font-bold text-slate-950">Exceptional / offline payment evidence</h2></div>
          <p className="mt-2 text-xs leading-5 text-slate-500">This manual evidence register is not the normal self-serve billing path. Every entry must remain reasoned and auditable.</p>
          {canMutate ? <form onSubmit={recordPayment} className="mt-4 grid gap-2 sm:grid-cols-2"><input required type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" className="h-10 rounded-xl border border-slate-300 px-3" /><select value={method} onChange={(e) => setMethod(e.target.value)} className="h-10 rounded-xl border border-slate-300 px-3">{["UPI","BANK_TRANSFER","CASH","CHEQUE","ONLINE","OTHER"].map((item) => <option key={item}>{item}</option>)}</select><input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="External reference / receipt" className="h-10 rounded-xl border border-slate-300 px-3 sm:col-span-2" /><button disabled={pending} className="h-10 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white sm:col-span-2">Record exceptional confirmed evidence</button></form> : null}
          <div className="mt-4 space-y-2">{exceptionalPayments.length === 0 ? <p className="text-sm text-slate-500">No exceptional payment evidence recorded.</p> : exceptionalPayments.map((payment: any) => <div key={payment.id} className="rounded-xl border border-slate-100 p-3"><div className="flex justify-between gap-2"><span className="font-semibold">₹{new Intl.NumberFormat("en-IN").format(Number(payment.amount))}</span><span className="text-xs font-semibold">{payment.status}</span></div><p className="text-xs text-slate-500">{payment.paymentMethod} · {date(payment.paymentDate)} · {payment.providerReference ?? payment.receiptReference ?? "No reference"}</p>{canMutate && payment.status !== "REVERSED" ? <button disabled={pending} onClick={() => void reverse(payment.id)} className="mt-2 text-xs font-semibold text-red-700">Reverse evidence</button> : null}</div>)}</div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-700" /><h2 className="font-bold text-slate-950">Lifecycle history</h2></div>
          <div className="mt-4 max-h-[520px] space-y-3 overflow-auto">{events.length === 0 ? <p className="text-sm text-slate-500">No lifecycle events.</p> : events.map((event: any) => <div key={event.id} className="border-l-2 border-orange-300 pl-3"><p className="text-sm font-semibold">{event.eventType.replaceAll("_", " ")}</p><p className="text-xs text-slate-500">{dateTime(event.createdAt)}{event.reason ? ` · ${event.reason}` : ""}</p></div>)}</div>
        </section>
      </div>

      {!currentProvider && providerMappingExpected ? <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><AlertTriangle className="mt-0.5 h-5 w-5 flex-none" /><span>This tenant has a paid subscription state without a mapped self-serve provider subscription. That can be valid for an exceptional/manual commercial arrangement, but it should be reviewed before assuming automated renewal or payment recovery.</span></div> : null}
    </div>
  );
}

function Action({ label, onClick, pending, tone = "normal" }: { label: string; onClick: () => void; pending: boolean; tone?: "normal" | "danger" }) { return <button type="button" disabled={pending} onClick={onClick} className={`rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-50 ${tone === "danger" ? "bg-red-50 text-red-700" : "bg-slate-950 text-white"}`}>{label}</button>; }
function Info({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) { return <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">{label}</p><p className={`mt-1 break-all text-sm font-semibold text-slate-900 ${mono ? "font-mono text-xs" : ""}`}>{value}</p></div>; }
function CommercialList({ title, icon, empty, children }: { title: string; icon: React.ReactNode; empty: string; children: React.ReactNode }) { const rows = Array.isArray(children) ? children : [children]; const hasRows = rows.some(Boolean); return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 text-slate-950">{icon}<h2 className="font-bold">{title}</h2></div><div className="mt-4 divide-y divide-slate-100">{hasRows ? children : <p className="py-6 text-sm text-slate-500">{empty}</p>}</div></section>; }
function Row({ title, subtitle }: { title: string; subtitle: string }) { return <div className="py-3 first:pt-0 last:pb-0"><p className="text-sm font-semibold text-slate-950">{title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p></div>; }
function date(value?: string | null) { return value ? new Date(value).toLocaleDateString("en-IN") : "—"; }
function dateTime(value?: string | null) { return value ? new Date(value).toLocaleString("en-IN") : "—"; }
function money(value: number, currency = "INR") { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value ?? 0)); }