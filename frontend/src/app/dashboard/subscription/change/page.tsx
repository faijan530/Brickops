"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, Loader2, ShieldCheck, TriangleAlert } from "lucide-react";
import { confirmPlanChange, previewPlanChange, type PlanChangePreview } from "@/modules/subscription/api";
import { getErrorMessage } from "@/utils/error";

export default function SubscriptionChangePage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-400">Loading plan change preview...</div>}>
      <SubscriptionChangeContent />
    </Suspense>
  );
}

function SubscriptionChangeContent() {
  const searchParams = useSearchParams();
  const rawPlanCode = (searchParams.get("plan") ?? "").trim().toUpperCase();
  const planCode = /^[A-Z0-9_-]{2,40}$/.test(rawPlanCode) && !["FREE", "LEGACY"].includes(rawPlanCode) ? rawPlanCode : "";
  const billingCycle = searchParams.get("cycle") === "MONTHLY" ? "MONTHLY" : "YEARLY";
  const [preview, setPreview] = useState<PlanChangePreview | null>(null);
  const [loading, setLoading] = useState(Boolean(planCode));
  const [confirming, setConfirming] = useState(false);
  const [scheduled, setScheduled] = useState<{ effectiveAt: string; targetName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!planCode) {
      setLoading(false);
      setPreview(null);
      return;
    }
    let active = true;
    setLoading(true);
    previewPlanChange({ planCode, billingCycle })
      .then((result) => {
        if (!active) return;
        setPreview(result);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setPreview(null);
        setError(getErrorMessage(err, "Unable to prepare the plan-change preview."));
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [billingCycle, planCode]);

  const actionCopy = useMemo(() => {
    if (!preview) return "Review required";
    if (preview.providerReplacementRequired) return "New payment authorization required";
    return preview.confirmationReady ? `Schedule ${preview.target.name}` : "Review required";
  }, [preview]);

  const confirm = async () => {
    if (!preview || !preview.confirmationReady) return;
    try {
      setConfirming(true);
      setError(null);
      const result = await confirmPlanChange({
        planCode: preview.target.code,
        billingCycle: preview.target.billingCycle === "MONTHLY" ? "MONTHLY" : "YEARLY",
        idempotencyKey: `change-${crypto.randomUUID()}`
      });
      setScheduled({ effectiveAt: result.effectiveAt, targetName: result.target.name });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to schedule this plan change."));
    } finally {
      setConfirming(false);
    }
  };

  if (!planCode) {
    return (
      <div className="mx-auto max-w-2xl rounded-[28px] border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-950">Choose a paid plan first</h1>
        <p className="mt-3 text-slate-600">Plan changes are available only between current BrickOps paid plans. Trial or expired accounts should activate a plan from Subscription & Billing.</p>
        <Link href="/dashboard/subscription#plans" className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-[#E9500E] px-5 font-semibold text-white">Compare Plans <ArrowRight className="ml-2 h-4 w-4" /></Link>
      </div>
    );
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl space-y-5"><div className="h-16 animate-pulse rounded-2xl bg-slate-200" /><div className="h-[420px] animate-pulse rounded-[28px] bg-slate-200" /></div>;
  }

  if (scheduled) {
    return (
      <div className="mx-auto max-w-2xl rounded-[30px] border border-emerald-200 bg-white p-7 text-center shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckCircle2 className="h-8 w-8" /></div>
        <p className="mt-5 text-sm font-bold uppercase tracking-[0.16em] text-emerald-700">Plan change scheduled</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Your current plan stays active until the billing period ends</h1>
        <p className="mt-4 text-base leading-7 text-slate-600">{scheduled.targetName} is scheduled for {formatDate(scheduled.effectiveAt)}. BrickOps switches entitlements only after the payment provider confirms the scheduled plan is active.</p>
        <Link href="/dashboard/subscription" className="mt-7 inline-flex min-h-12 items-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white">Back to Billing Center</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <div>
        <Link href="/dashboard/subscription" className="inline-flex min-h-10 items-center text-sm font-semibold text-slate-500 hover:text-slate-900"><ArrowLeft className="mr-1.5 h-4 w-4" />Subscription & Billing</Link>
        <p className="mt-4 text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Paid plan change review</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Review the next billing-period plan</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Your current paid plan remains unchanged until the provider confirms the scheduled change at the billing-period boundary.</p>
      </div>

      {error ? (
        <div className="rounded-[22px] border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <Link href="/dashboard/subscription" className="mt-3 inline-flex font-semibold underline underline-offset-2">Return to Subscription & Billing</Link>
        </div>
      ) : null}

      {preview ? (
        <>
          <section className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
            <PlanCard eyebrow="Current plan" name={preview.current.name} amount={preview.current.amount} currency={preview.current.currency} cycle={preview.current.billingCycle} />
            <div className="flex items-center justify-center"><ArrowRight className="h-5 w-5 rotate-90 text-slate-400 sm:rotate-0" /></div>
            <PlanCard eyebrow="Next plan" name={preview.target.name} amount={preview.target.amount} currency={preview.target.currency} cycle={preview.target.billingCycle} highlight />
          </section>

          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_55px_rgba(15,23,42,0.05)] sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-orange-50 text-orange-700"><CalendarClock className="h-5 w-5" /></div>
              <div>
                <h2 className="text-xl font-bold text-slate-950">Safe cycle-end change</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description(preview)}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Detail label="Change type" value={humanize(preview.changeType)} />
              <Detail label="Effective date" value={formatDate(preview.effectiveAt)} />
              <Detail label="Provider capability" value={humanize(preview.providerUpdateCapability)} />
              <Detail label="Commercial adjustment" value="No mid-cycle adjustment" />
            </div>

            {preview.providerReplacementRequired ? (
              <div className="mt-6 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><TriangleAlert className="mt-0.5 h-5 w-5 flex-none" /><span>Your existing payment mandate cannot be changed in place. BrickOps leaves the current plan untouched and will not create a second subscription from this screen.</span></div>
            ) : (
              <div className="mt-6 flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900"><ShieldCheck className="mt-0.5 h-5 w-5 flex-none" /><span>The provider schedules this change on the existing recurring subscription. Your current access continues until the current paid period ends.</span></div>
            )}

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Link href="/dashboard/subscription#plans" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700">Choose another plan</Link>
              {preview.confirmationReady ? (
                <button type="button" onClick={confirm} disabled={confirming} className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{confirming ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Scheduling…</> : actionCopy}</button>
              ) : (
                <button type="button" disabled className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-slate-200 px-5 text-sm font-semibold text-slate-500">{actionCopy}</button>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function PlanCard({ eyebrow, name, amount, currency, cycle, highlight = false }: { eyebrow: string; name: string; amount: number; currency: string; cycle: string; highlight?: boolean }) {
  return <article className={`rounded-[26px] border p-6 ${highlight ? "border-orange-300 bg-orange-50/40" : "border-slate-200 bg-white"}`}><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">{eyebrow}</p><h2 className="mt-2 text-2xl font-bold text-slate-950">{name}</h2><p className="mt-4 text-2xl font-bold text-slate-950">{formatMoney(amount, currency)}</p><p className="mt-1 text-sm text-slate-500">{cycle === "YEARLY" ? "per year" : "per month"}</p></article>;
}
function Detail({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></div>; }
function description(preview: PlanChangePreview) {
  if (preview.providerReplacementRequired) return "The existing recurring-payment mandate cannot be changed in place. Your current plan remains active and unchanged until a supported replacement authorization is completed.";
  return `Your current plan remains active until ${formatDate(preview.effectiveAt)}. The selected plan is scheduled for the next billing period, so BrickOps avoids an unexpected mid-cycle plan or price switch.`;
}
function humanize(value: string) { return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase()); }
function formatMoney(amount: number, currency: string) { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); }
function formatDate(value: string | null) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
