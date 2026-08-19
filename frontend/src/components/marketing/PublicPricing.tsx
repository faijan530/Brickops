"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ShieldCheck, Sparkles } from "lucide-react";
import { fetchPublicPlans, type PublicPlan } from "@/modules/marketing/public-api";

const featureLabels: Record<string, string> = {
  advancedReports: "Advanced business reports",
  exports: "Report exports",
  offlinePwa: "Offline/PWA when released",
  notifications: "Automated notifications when released",
  transport: "Transport workflows when released"
};

const bestFor: Record<string, string> = {
  FREE: "For small plants starting digital operations",
  PLANT: "For one plant running complete daily operations",
  PRO: "For owners who need deeper reporting and automation",
  MULTI_PLANT: "For businesses managing multiple plants",
  ENTERPRISE: "For larger groups with custom requirements"
};

const defaultHighlights: Record<string, string[]> = {
  FREE: ["1 plant", "Production, stock and sales", "Customer/vendor accounts", "Labour and expenses", "Standard dashboard & reports", "No card required"],
  PLANT: ["1 plant", "Complete daily operations", "Exports", "Full operational history", "Owner-ready reporting", "Self-serve upgrade path"],
  PRO: ["1 plant", "Everything in Plant", "Advanced reports", "Richer automation readiness", "Priority growth tier", "Self-serve billing"],
  MULTI_PLANT: ["Up to 3 plants", "Everything in Pro", "Multi-plant scale", "Consolidated growth path", "Higher operational allowance", "Self-serve billing"]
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
        const safeRows = rows.filter((plan) => plan.code !== "LEGACY").sort((a, b) => a.sortOrder - b.sortOrder);
        setPlans(preview ? safeRows.slice(0, 3) : safeRows);
        setState(safeRows.length ? "ready" : "fallback");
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
      <div aria-label="Loading pricing" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((item) => <div key={item} className={`${preview ? "h-[300px]" : "h-[440px]"} animate-pulse rounded-[28px] border border-slate-200 bg-slate-100`} />)}
      </div>
    );
  }

  if (state === "fallback") {
    if (preview) {
      return (
        <div className="grid gap-6 rounded-[30px] border border-orange-200 bg-[linear-gradient(135deg,#fff7ed_0%,#ffffff_64%,#f8fafc_100%)] p-6 shadow-[0_24px_70px_rgba(15,23,42,0.06)] sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex gap-4">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-orange-100 text-orange-700"><Sparkles className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Paid-plan pricing is refreshing</p>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-slate-950">You can still start BrickOps FREE today.</h3>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">The ₹0 FREE plan remains available with no card required. We only show paid prices when the current published price is available.</p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
            <Link href="/register?plan=FREE" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(233,80,14,0.20)]">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
            <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800">Ask about paid plans</Link>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-[30px] border border-orange-200 bg-[linear-gradient(135deg,#fff7ed_0%,#ffffff_72%)] p-6 shadow-[0_24px_70px_rgba(15,23,42,0.06)] sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-700"><Sparkles className="h-5 w-5" /></div>
        <p className="mt-5 text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Paid-plan pricing is refreshing</p>
        <h3 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-slate-950">Start FREE now, or talk to us about the right paid plan.</h3>
        <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">BrickOps does not display an old or guessed paid price. The ₹0 FREE plan remains available without a card while current paid-plan pricing is unavailable.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/register?plan=FREE" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(233,80,14,0.22)]">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
          <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800">Ask about paid plans</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {!preview ? (
        <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
          <div>
            <p className="text-sm font-semibold text-slate-950">Choose how you want to pay</p>
            <p className="mt-1 text-sm text-slate-500">Switch anytime before checkout. The server confirms the final amount.</p>
          </div>
          <div className="inline-flex rounded-2xl bg-slate-100 p-1" role="group" aria-label="Billing cycle">
            <button type="button" aria-pressed={cycle === "MONTHLY"} className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${cycle === "MONTHLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`} onClick={() => setCycle("MONTHLY")}>Monthly</button>
            <button type="button" aria-pressed={cycle === "YEARLY"} className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${cycle === "YEARLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`} onClick={() => setCycle("YEARLY")}>
              Annual {bestAnnualSaving > 0 ? <span className="ml-1 text-emerald-700">Save up to {bestAnnualSaving}%</span> : null}
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => {
          const isFree = plan.code === "FREE";
          const requestedCycle: Cycle = isFree ? "MONTHLY" : cycle;
          const selectedPrice = priceFor(plan, requestedCycle);
          const alternatePrice = isFree
            ? plan.prices[0]
            : priceFor(plan, requestedCycle === "YEARLY" ? "MONTHLY" : "YEARLY") ?? plan.prices[0];
          const price = selectedPrice ?? alternatePrice;
          const selfServePrice = price && (price.billingCycle === "MONTHLY" || price.billingCycle === "YEARLY") ? price : null;
          const selectedCycle: Cycle = selfServePrice?.billingCycle === "MONTHLY"
            ? "MONTHLY"
            : selfServePrice?.billingCycle === "YEARLY"
              ? "YEARLY"
              : requestedCycle;
          const showingAlternateCycle = !isFree && !selectedPrice && Boolean(selfServePrice);
          const enabled = Object.entries(plan.features).filter(([, value]) => value === true).map(([key]) => featureLabels[key] ?? humanize(key));
          const highlights = [...(defaultHighlights[plan.code] ?? []), ...enabled].slice(0, 6);
          const cta = plan.code === "ENTERPRISE" || !selfServePrice
            ? { label: "Talk to Sales", href: "/contact?intent=enterprise" }
            : isFree
              ? { label: "Start Free", href: "/register?plan=FREE" }
              : { label: `Choose ${plan.name}`, href: `/checkout?plan=${encodeURIComponent(plan.code)}&cycle=${selectedCycle}` };

          return (
            <article key={plan.id} className={`relative flex min-h-[470px] overflow-hidden rounded-[28px] border bg-white p-6 transition duration-200 hover:-translate-y-1 hover:shadow-[0_24px_70px_rgba(15,23,42,0.10)] ${plan.isRecommended ? "border-orange-300 shadow-[0_18px_60px_rgba(233,80,14,0.12)]" : "border-slate-200 shadow-[0_18px_50px_rgba(15,23,42,0.05)]"}`}>
              {plan.isRecommended ? <div className="absolute right-4 top-4 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800">Most Popular</div> : null}
              <div className="flex w-full flex-col">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">{plan.name}</p>
                  <h3 className="mt-3 text-xl font-bold tracking-tight text-slate-950">{bestFor[plan.code] ?? "A flexible BrickOps plan"}</h3>
                  <div className="mt-5 min-h-[76px]">
                    {isFree ? (
                      <><p className="text-5xl font-bold tracking-[-0.04em] text-slate-950">₹0</p><p className="mt-1 text-sm font-medium text-emerald-700">Free · no card required</p></>
                    ) : selfServePrice ? (
                      <>
                        <div className="flex items-end gap-2"><p className="text-4xl font-bold tracking-[-0.04em] text-slate-950">{formatMoney(selfServePrice.amount, selfServePrice.currency)}</p><span className="pb-1 text-sm text-slate-500">/{selfServePrice.billingCycle === "YEARLY" ? "year" : "month"}</span></div>
                        {selfServePrice.billingCycle === "YEARLY" ? <p className="mt-1 text-sm text-slate-500">≈ {formatMoney(selfServePrice.amount / 12, selfServePrice.currency)}/month · billed annually</p> : <p className="mt-1 text-sm text-slate-500">Billed monthly</p>}
                        {showingAlternateCycle ? <p className="mt-1 text-xs font-medium text-amber-700">{cycle === "YEARLY" ? "Annual" : "Monthly"} billing is not currently available for this plan; showing {selectedCycle === "YEARLY" ? "annual" : "monthly"} pricing.</p> : null}
                      </>
                    ) : <p className="text-2xl font-bold text-slate-950">Custom pricing</p>}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2 text-sm"><PlanStat label="Plants" value={plan.maxPlants ?? "Flexible"} /><PlanStat label="Users" value={plan.maxUsers ?? "Generous"} /></div>
                <ul className="mt-6 space-y-3 text-sm text-slate-600">{(highlights.length ? highlights : ["Core BrickOps operations", "Role-based access", "Operational history"]).map((feature) => <li key={feature} className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" /><span>{feature}</span></li>)}</ul>

                <div className="mt-auto pt-7">
                  <Link href={cta.href} className={`inline-flex min-h-12 w-full items-center justify-center rounded-2xl px-5 text-sm font-semibold transition ${plan.isRecommended || isFree ? "bg-[#E9500E] text-white shadow-[0_14px_34px_rgba(233,80,14,0.22)] hover:bg-orange-700" : "bg-slate-950 text-white hover:bg-slate-800"}`}>
                    {cta.label}<ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                  <p className="mt-3 text-center text-xs text-slate-500">{isFree ? "Start now. Upgrade later." : "Sign in or create an account; taxes are shown before secure payment."}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {!preview ? (
        <div className="mt-8 grid gap-3 rounded-[24px] border border-slate-200 bg-[#F8FAFC] p-5 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
          {["Role-based access", "Tenant-isolated records", "No per-transaction charge", "Core data integrity"].map((item) => <div key={item} className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 flex-none text-emerald-600" /><span>{item}</span></div>)}
        </div>
      ) : null}
    </div>
  );
}

function priceFor(plan: PublicPlan, cycle: Cycle) { return plan.prices.find((price) => price.billingCycle === cycle); }
function formatMoney(amount: number, currency: string) { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount); }
function humanize(value: string) { return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (char) => char.toUpperCase()); }
function PlanStat({ label, value }: { label: string; value: string | number }) { return <div className="rounded-2xl bg-slate-50 px-3 py-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-bold text-slate-900">{value}</p></div>; }
