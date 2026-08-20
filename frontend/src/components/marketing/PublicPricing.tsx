"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { fetchPublicPlans, type PublicPlan } from "@/modules/marketing/public-api";

const bestFor: Record<string, string> = {
  FREE: "For small plants starting digital operations",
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
        const safeRows = rows.filter((plan) => plan.code !== "LEGACY").sort((a, b) => a.sortOrder - b.sortOrder);
        // On preview mode (homepage), display exactly the two core cards: FREE & PRO
        if (preview) {
          const featured = safeRows.filter((p) => p.code === "FREE" || p.code === "PRO");
          setPlans(featured.length === 2 ? featured : safeRows.slice(0, 2));
        } else {
          setPlans(safeRows);
        }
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
      <div aria-label="Loading pricing" className={`grid gap-6 ${preview ? "max-w-4xl mx-auto md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {[1, 2].map((item) => (
          <div key={item} className="h-[460px] animate-pulse rounded-3xl border border-slate-200 bg-slate-100/80" />
        ))}
      </div>
    );
  }

  if (state === "fallback") {
    if (preview) {
      return (
        <div className="mx-auto max-w-4xl rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50/80 via-white to-slate-50 p-6 shadow-md sm:p-8 lg:flex lg:items-center lg:justify-between lg:gap-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-orange-100 text-[#E9500E]">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">Paid-plan pricing is refreshing</p>
              <h3 className="mt-1 text-xl font-bold tracking-tight text-slate-950">You can still start BrickOps FREE today.</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">The ₹0 FREE plan remains available with no card required. We only show paid prices when the current published price is available.</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row lg:mt-0 lg:flex-col">
            <Link href="/register?plan=FREE" className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700">
              Start Free <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
            <Link href="/book-demo" className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50">
              Ask about paid plans
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50/80 via-white to-slate-50 p-6 shadow-md sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-[#E9500E]"><Sparkles className="h-6 w-6" /></div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">Paid-plan pricing is refreshing</p>
        <h3 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-slate-950">Start FREE now, or talk to us about the right paid plan.</h3>
        <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">BrickOps does not display an old or guessed paid price. The ₹0 FREE plan remains available without a card while current paid-plan pricing is unavailable.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/register?plan=FREE" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-orange-700">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
          <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50">Ask about paid plans</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {!preview ? (
        <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
          <div>
            <p className="text-sm font-bold text-slate-950">Choose how you want to pay</p>
            <p className="mt-0.5 text-xs text-slate-500">Switch anytime before checkout. The server confirms the final amount.</p>
          </div>
          <div className="inline-flex rounded-2xl bg-slate-100 p-1" role="group" aria-label="Billing cycle">
            <button
              type="button"
              aria-pressed={cycle === "MONTHLY"}
              className={`min-h-10 rounded-xl px-4 text-xs sm:text-sm font-bold transition-all ${cycle === "MONTHLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-900"}`}
              onClick={() => setCycle("MONTHLY")}
            >
              Monthly
            </button>
            <button
              type="button"
              aria-pressed={cycle === "YEARLY"}
              className={`min-h-10 rounded-xl px-4 text-xs sm:text-sm font-bold transition-all ${cycle === "YEARLY" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-900"}`}
              onClick={() => setCycle("YEARLY")}
            >
              Annual {bestAnnualSaving > 0 ? <span className="ml-1 text-emerald-700 font-extrabold">Save {bestAnnualSaving}%</span> : null}
            </button>
          </div>
        </div>
      ) : null}

      {/* Grid: 2 Centered Cards in Preview Mode, 3 Columns on Full Pricing Page */}
      <div className={`grid gap-6 ${preview ? "mx-auto max-w-4xl md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {plans.map((plan) => {
          const isFree = plan.code === "FREE";
          const monthlyPriceObj = priceFor(plan, "MONTHLY");
          const yearlyPriceObj = priceFor(plan, "YEARLY");

          const requestedCycle: Cycle = isFree ? "MONTHLY" : cycle;
          const selectedPrice = priceFor(plan, requestedCycle);
          const alternatePrice = isFree
            ? plan.prices[0]
            : priceFor(plan, requestedCycle === "YEARLY" ? "MONTHLY" : "YEARLY") ?? plan.prices[0];
          const activePrice = selectedPrice ?? alternatePrice;
          const hasYearlyPlan = Boolean(yearlyPriceObj);
          const hasMonthlyPlan = Boolean(monthlyPriceObj);

          // In preview mode: prominently highlight the monthly price
          let displayAmount = 0;
          let displaySuffix = "/month";
          let currency = "INR";

          if (isFree) {
            displayAmount = 0;
            displaySuffix = "/month";
          } else if (preview) {
            if (monthlyPriceObj) {
              displayAmount = monthlyPriceObj.amount;
              currency = monthlyPriceObj.currency;
            } else if (yearlyPriceObj) {
              displayAmount = Math.round(yearlyPriceObj.amount / 12);
              currency = yearlyPriceObj.currency;
            }
            displaySuffix = "/month";
          } else if (activePrice) {
            displayAmount = activePrice.amount;
            currency = activePrice.currency;
            displaySuffix = activePrice.billingCycle === "YEARLY" ? "/year" : "/month";
          }

          const selectedCycle: Cycle = preview
            ? (hasYearlyPlan ? "YEARLY" : "MONTHLY")
            : (activePrice?.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY");

          const showingAlternateCycle = !isFree && !selectedPrice && Boolean(activePrice);

          const highlights = Array.isArray(plan.features) ? plan.features : [];
          
          const cta = plan.code === "ENTERPRISE" || (!isFree && !monthlyPriceObj && !yearlyPriceObj)
            ? { label: "Talk to Sales", href: "/contact?intent=enterprise" }
            : isFree
              ? { label: "Start Free", href: "/register?plan=FREE" }
              : { label: `Choose ${plan.name}`, href: `/checkout?plan=${encodeURIComponent(plan.code)}&cycle=${selectedCycle}` };

          return (
            <article
              key={plan.id}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border transition-all duration-300 hover:-translate-y-1 ${
                plan.isRecommended
                  ? "border-orange-400/90 bg-gradient-to-b from-orange-50/40 via-white to-white p-6 sm:p-7 shadow-[0_12px_44px_rgba(233,80,14,0.14)] hover:shadow-[0_24px_64px_rgba(233,80,14,0.22)] ring-1 ring-orange-200"
                  : "border-slate-200/90 bg-white p-6 sm:p-7 shadow-[0_4px_24px_rgba(15,27,51,0.05)] hover:border-slate-300 hover:shadow-[0_20px_50px_rgba(15,27,51,0.10)]"
              }`}
            >
              {plan.isRecommended ? (
                <div className="absolute right-5 top-5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#E9500E] to-[#D9470A] px-3 py-1 text-[11px] font-extrabold tracking-wide text-white shadow-xs">
                    <Sparkles className="h-3 w-3" />
                    Most Popular
                  </span>
                </div>
              ) : null}

              <div>
                {/* Plan Header */}
                <div>
                  <span className="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-[#D9470A]">
                    {plan.name}
                  </span>
                  <h3 className="mt-1.5 text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
                    {bestFor[plan.code] ?? "A flexible BrickOps plan"}
                  </h3>
                </div>

                {/* Price Display */}
                <div className="mt-5 rounded-2xl bg-slate-50/80 border border-slate-100 p-4">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                      {isFree ? "₹0" : formatMoney(displayAmount, currency)}
                    </span>
                    <span className="text-sm font-bold text-slate-500 sm:text-base">
                      {displaySuffix}
                    </span>
                  </div>

                  {/* Yearly Billing Details in Small Font Size */}
                  <div className="mt-1.5 min-h-[22px]">
                    {isFree ? (
                      <p className="text-xs font-medium text-emerald-700">
                        Free · no card required
                      </p>
                    ) : preview && hasYearlyPlan ? (
                      <p className="text-xs font-medium text-slate-500">
                        Billed annually at <span className="font-bold text-slate-700">{formatMoney(yearlyPriceObj!.amount, yearlyPriceObj!.currency)}/year</span>
                        {plan.annualSavingPercent > 0 ? (
                          <span className="ml-1.5 inline-block rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200/60">
                            Save {plan.annualSavingPercent}%
                          </span>
                        ) : null}
                      </p>
                    ) : !preview && activePrice?.billingCycle === "YEARLY" ? (
                      <p className="text-xs font-medium text-slate-500">
                        {monthlyPriceObj ? `Monthly plan: ${formatMoney(monthlyPriceObj.amount, monthlyPriceObj.currency)}/month · ` : ""}
                        annual plan billed yearly
                      </p>
                    ) : (
                      <p className="text-xs font-medium text-slate-500">
                        Billed monthly
                      </p>
                    )}
                    {showingAlternateCycle ? (
                      <p className="mt-1 text-xs font-medium text-amber-700">
                        {cycle === "YEARLY" ? "Annual" : "Monthly"} billing is not currently available for this plan; showing {selectedCycle === "YEARLY" ? "annual" : "monthly"} pricing.
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Capacity Stats */}
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <PlanStat label="Plants Supported" value={plan.maxPlants ? `${plan.maxPlants} Plant` : "Flexible"} />
                  <PlanStat label="User Seats" value={plan.maxUsers ? `${plan.maxUsers} Users` : "Generous"} />
                </div>

                {/* Features Highlights */}
                {highlights.length ? (
                  <div className="mt-6 border-t border-slate-100 pt-5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                      Included Workflows
                    </p>
                    <ul className="mt-3 space-y-2.5 text-xs sm:text-sm text-slate-600">
                      {highlights.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
                          <span className="leading-5">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              {/* Action CTA */}
              <div className="mt-8 pt-4">
                <Link
                  href={cta.href}
                  className={`inline-flex min-h-[50px] w-full items-center justify-center rounded-2xl px-6 text-sm sm:text-base font-bold transition-all duration-200 hover:-translate-y-0.5 ${
                    plan.isRecommended
                      ? "bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] text-white shadow-[0_12px_28px_rgba(233,80,14,0.28)] hover:shadow-[0_16px_36px_rgba(233,80,14,0.38)]"
                      : "bg-[#0F1B33] text-white shadow-[0_8px_20px_rgba(15,27,51,0.14)] hover:bg-[#1A2C50]"
                  }`}
                >
                  <span>{cta.label}</span>
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
                <p className="mt-2.5 text-center text-[11px] text-slate-500">
                  {isFree ? "Start now · Upgrade anytime" : "Sign in or create account · Taxes shown before checkout"}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {!preview ? (
        <div className="mt-8 grid gap-3 rounded-3xl border border-slate-200/80 bg-[#F8FAFC] p-5 text-xs sm:text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
          {["Role-based access", "Tenant-isolated records", "No per-transaction charge", "Core data integrity"].map((item) => (
            <div key={item} className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 flex-none text-emerald-600" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function priceFor(plan: PublicPlan, cycle: Cycle) {
  return plan.prices.find((price) => price.billingCycle === cycle);
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0
  }).format(amount);
}

function PlanStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/90 px-3.5 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-extrabold text-slate-900">{value}</p>
    </div>
  );
}
