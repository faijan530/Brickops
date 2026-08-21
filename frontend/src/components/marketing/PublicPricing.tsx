"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { fetchPublicPlans, type PublicPlan, type PublicPlanPrice } from "@/modules/marketing/public-api";

const bestFor: Record<string, string> = {
  PLANT: "For one plant running complete daily operations",
  PRO: "For owners who need deeper reporting and automation",
  MULTI_PLANT: "For businesses managing multiple plants",
  ENTERPRISE: "For larger groups with custom requirements"
};

type Cycle = "MONTHLY" | "YEARLY";

export function PublicPricing({ preview = false }: { preview?: boolean }) {
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  const [cycle, setCycle] = useState<Cycle>("YEARLY");

  useEffect(() => {
    let active = true;
    fetchPublicPlans()
      .then((rows) => {
        if (!active) return;
        const paid = rows
          .filter((plan) => !["FREE", "LEGACY"].includes(plan.code))
          .sort((a, b) => a.sortOrder - b.sortOrder);
        if (preview) {
          const preferred = paid.filter((plan) => ["PLANT", "PRO"].includes(plan.code));
          setPlans((preferred.length >= 2 ? preferred : paid).slice(0, 2));
        } else {
          setPlans(paid);
        }
        setState(paid.length ? "ready" : "fallback");
      })
      .catch(() => active && setState("fallback"));
    return () => { active = false; };
  }, [preview]);

  const bestAnnualSaving = useMemo(
    () => Math.max(0, ...plans.map((plan) => plan.annualSavingPercent ?? 0)),
    [plans]
  );

  if (state === "loading") {
    return (
      <div aria-label="Loading pricing" className={`grid gap-6 ${preview ? "mx-auto max-w-4xl md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4"}`}>
        {[1, 2].map((item) => <div key={item} className="h-[440px] animate-pulse rounded-3xl border border-slate-200 bg-slate-100/80" />)}
      </div>
    );
  }

  if (state === "fallback") {
    return (
      <div className="rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-slate-50 p-6 shadow-sm sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-[#E9500E]"><Sparkles className="h-6 w-6" /></div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">Live pricing is refreshing</p>
        <h3 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-slate-950">We won&apos;t show an old price or guess a trial period.</h3>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">BrickOps plans, prices and trial days are controlled from the live subscription system. Please retry shortly or talk to us if you need help choosing a plan.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-bold text-white hover:bg-orange-700">View Plans <ArrowRight className="ml-2 h-4 w-4" /></Link>
          <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50">Book a Demo</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {!preview ? (
        <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
          <div>
            <p className="text-sm font-bold text-slate-950">Choose monthly or annual billing</p>
            <p className="mt-0.5 text-xs text-slate-500">Plan price and trial eligibility are revalidated securely when you create your account.</p>
          </div>
          <div className="inline-flex rounded-2xl bg-slate-100 p-1" role="group" aria-label="Billing cycle">
            <button type="button" aria-pressed={cycle === "MONTHLY"} className={`min-h-10 rounded-xl px-4 text-sm font-bold transition ${cycle === "MONTHLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-900"}`} onClick={() => setCycle("MONTHLY")}>Monthly</button>
            <button type="button" aria-pressed={cycle === "YEARLY"} className={`min-h-10 rounded-xl px-4 text-sm font-bold transition ${cycle === "YEARLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-900"}`} onClick={() => setCycle("YEARLY")}>Annual {bestAnnualSaving > 0 ? <span className="ml-1 text-emerald-700">Save up to {bestAnnualSaving}%</span> : null}</button>
          </div>
        </div>
      ) : null}

      <div className={`grid gap-6 ${preview ? "mx-auto max-w-4xl md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4"}`}>
        {plans.map((plan) => {
          const monthly = priceFor(plan, "MONTHLY");
          const yearly = priceFor(plan, "YEARLY");
          const requested = preview ? (yearly ?? monthly) : priceFor(plan, cycle);
          const fallbackPrice = requested ?? (cycle === "YEARLY" ? monthly : yearly) ?? plan.prices[0];
          const selectedCycle: Cycle = fallbackPrice?.billingCycle === "MONTHLY" ? "MONTHLY" : "YEARLY";
          const trialAvailable = plan.trialDays > 0 && plan.ctaMode === "START_TRIAL";
          const selfServe = Boolean(fallbackPrice) && plan.ctaMode !== "TALK_TO_SALES";
          const cta = selfServe
            ? {
                label: trialAvailable ? `Start ${plan.trialDays}-Day Trial` : `Choose ${plan.name}`,
                href: `/register?plan=${encodeURIComponent(plan.code)}&cycle=${selectedCycle}`
              }
            : { label: "Talk to Sales", href: "/contact?intent=enterprise" };

          return (
            <article key={plan.id} className={`relative flex h-full flex-col overflow-hidden rounded-3xl border bg-white p-6 transition duration-300 hover:-translate-y-1 sm:p-7 ${plan.isRecommended ? "border-orange-400 shadow-[0_18px_60px_rgba(233,80,14,0.16)] ring-1 ring-orange-200" : "border-slate-200 shadow-[0_8px_30px_rgba(15,27,51,0.06)] hover:shadow-[0_18px_48px_rgba(15,27,51,0.10)]"}`}>
              {plan.isRecommended ? <span className="absolute right-5 top-5 inline-flex items-center gap-1 rounded-full bg-[#E9500E] px-3 py-1 text-[11px] font-extrabold text-white"><Sparkles className="h-3 w-3" />Most Popular</span> : null}
              <div className="pr-20">
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#D9470A]">{plan.name}</p>
                <h3 className="mt-2 min-h-[48px] text-lg font-bold leading-6 text-slate-950">{bestFor[plan.code] ?? "Flexible BrickOps operations"}</h3>
              </div>

              <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                {fallbackPrice ? (
                  <>
                    <div className="flex items-baseline gap-1"><span className="text-4xl font-extrabold tracking-tight text-slate-950">{formatMoney(fallbackPrice.amount, fallbackPrice.currency)}</span><span className="text-sm font-bold text-slate-500">/{fallbackPrice.billingCycle === "YEARLY" ? "year" : "month"}</span></div>
                    {preview && yearly && monthly ? <p className="mt-1.5 text-xs text-slate-500">Monthly option: {formatMoney(monthly.amount, monthly.currency)}/month</p> : null}
                  </>
                ) : <p className="text-3xl font-extrabold text-slate-950">Custom pricing</p>}
                <div className="mt-3 min-h-[42px] rounded-xl border px-3 py-2 text-xs leading-5">
                  {trialAvailable ? <p className="font-semibold text-emerald-700"><span className="font-extrabold">{plan.trialDays}-day free trial</span> · no card required to start</p> : <p className="font-semibold text-slate-600">{selfServe ? "Payment required before operational access" : "Assisted commercial plan"}</p>}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <Stat label="Plants" value={plan.maxPlants ? `${plan.maxPlants}` : "Flexible"} />
                <Stat label="Users" value={plan.maxUsers ? `${plan.maxUsers}` : "Flexible"} />
              </div>

              {plan.features.length ? (
                <ul className="mt-6 flex-1 space-y-2.5 border-t border-slate-100 pt-5 text-sm text-slate-600">
                  {plan.features.slice(0, 7).map((feature) => <li key={feature} className="flex items-start gap-2.5"><Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" /><span className="leading-5">{feature}</span></li>)}
                </ul>
              ) : <div className="mt-6 flex-1 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm leading-6 text-slate-600">Plan capabilities are shown from the approved BrickOps subscription catalogue.</div>}

              <Link href={cta.href} className={`mt-7 inline-flex min-h-12 items-center justify-center rounded-2xl px-5 text-sm font-bold transition ${plan.isRecommended ? "bg-[#E9500E] text-white hover:bg-orange-700" : "bg-slate-950 text-white hover:bg-slate-800"}`}>{cta.label}<ArrowRight className="ml-2 h-4 w-4" /></Link>
              <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500"><ShieldCheck className="h-3.5 w-3.5" />Server-verified plan, price and trial</div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function priceFor(plan: PublicPlan, cycle: Cycle): PublicPlanPrice | undefined {
  return plan.prices.find((price) => price.billingCycle === cycle);
}

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString("en-IN")}`;
  }
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-100 bg-white px-3 py-3"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></div>;
}
