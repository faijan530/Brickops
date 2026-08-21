"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Building2, Check, CheckCircle2, ShieldCheck, Sparkles, Users } from "lucide-react";
import { motion } from "framer-motion";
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
    return () => {
      active = false;
    };
  }, [preview]);

  const bestAnnualSaving = useMemo(
    () => Math.max(0, ...plans.map((plan) => plan.annualSavingPercent ?? 0)),
    [plans]
  );

  if (state === "loading") {
    return (
      <div aria-label="Loading pricing" className={`grid gap-6 ${preview ? "mx-auto max-w-4xl md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4"}`}>
        {[1, 2].map((item) => (
          <div key={item} className="h-[440px] animate-pulse rounded-[24px] border border-slate-200 bg-slate-100/80" />
        ))}
      </div>
    );
  }

  if (state === "fallback") {
    return (
      <div className="rounded-[24px] border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-slate-50 p-6 shadow-sm sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-[#E9500E]">
          <Sparkles className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">Live pricing is refreshing</p>
        <h3 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight text-slate-950">We won&apos;t show an old price or guess a trial period.</h3>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">BrickOps plans, prices and trial days are controlled from the live subscription system. Please retry shortly or talk to us if you need help choosing a plan.</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/pricing" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-bold text-white hover:bg-orange-700">
            View Plans <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
          <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50">
            Book a Demo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:px-6 sm:py-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-bold text-[#0F1B33]">Choose how you want to pay</span>
          {bestAnnualSaving > 0 ? (
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              Save {bestAnnualSaving}% with yearly
            </span>
          ) : null}
        </div>
        <div className="relative inline-flex h-11 items-center rounded-full border border-slate-200 bg-slate-100/90 p-1 shadow-inner" role="group" aria-label="Billing cycle">
          <button
            type="button"
            aria-pressed={cycle === "MONTHLY"}
            className={`relative z-10 inline-flex h-9 items-center justify-center rounded-full px-5 text-xs sm:text-sm font-bold transition-colors ${
              cycle === "MONTHLY" ? "text-white" : "text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setCycle("MONTHLY")}
          >
            {cycle === "MONTHLY" && (
              <motion.span
                layoutId="billingCycleActiveTab"
                className="absolute inset-0 z-[-1] rounded-full bg-[#0F1B33] shadow-sm"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={cycle === "YEARLY"}
            className={`relative z-10 inline-flex h-9 items-center justify-center rounded-full px-5 text-xs sm:text-sm font-bold transition-colors ${
              cycle === "YEARLY" ? "text-white" : "text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setCycle("YEARLY")}
          >
            {cycle === "YEARLY" && (
              <motion.span
                layoutId="billingCycleActiveTab"
                className="absolute inset-0 z-[-1] rounded-full bg-[#0F1B33] shadow-sm"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            Yearly
          </button>
        </div>
      </div>

      <div className={`grid gap-6 ${preview ? "mx-auto max-w-4xl md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-4"}`}>
        {plans.map((plan) => {
          const monthly = priceFor(plan, "MONTHLY");
          const yearly = priceFor(plan, "YEARLY");
          const requested = priceFor(plan, cycle);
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

          const originalAnnualAmount = monthly && yearly ? monthly.amount * 12 : undefined;
          const showDiscount = selectedCycle === "YEARLY" && plan.annualSavingPercent > 0;

          return (
            <article
              key={plan.id}
              className={`relative flex h-full flex-col overflow-hidden rounded-[24px] bg-white p-6 sm:p-7 transition-all duration-300 ${
                plan.isRecommended
                  ? "border-2 border-[#E9500E] shadow-[0_14px_40px_rgba(233,80,14,0.12)] hover:shadow-[0_20px_48px_rgba(233,80,14,0.18)] hover:-translate-y-0.5"
                  : "border border-slate-200 shadow-[0_8px_30px_rgba(15,27,51,0.05)] hover:shadow-[0_16px_40px_rgba(15,27,51,0.09)] hover:-translate-y-0.5"
              }`}
            >
              {plan.isRecommended ? (
                <span className="absolute right-5 top-5 inline-flex items-center gap-1 rounded-full bg-[#E9500E] px-3 py-1 text-[11px] font-extrabold text-white shadow-xs">
                  <Sparkles className="h-3 w-3" />
                  Most Popular
                </span>
              ) : null}

              <div className="pr-20">
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#D9470A]">{plan.name}</p>
                <h3 className="mt-2 min-h-[44px] text-base sm:text-lg font-bold leading-6 text-[#0F1B33]">
                  {bestFor[plan.code] ?? "Flexible BrickOps operations"}
                </h3>
              </div>

              <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                {fallbackPrice ? (
                  <motion.div key={cycle} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                    <div className="flex flex-wrap items-baseline gap-2">
                      {selectedCycle === "YEARLY" && originalAnnualAmount && originalAnnualAmount > fallbackPrice.amount ? (
                        <span className="text-sm font-semibold text-slate-400 line-through sm:text-base">
                          {formatMoney(originalAnnualAmount, fallbackPrice.currency)}
                        </span>
                      ) : null}
                      <span className="text-3xl font-extrabold tracking-tight text-[#0F1B33] sm:text-4xl">
                        {formatMoney(fallbackPrice.amount, fallbackPrice.currency)}
                      </span>
                      <span className="text-xs font-bold text-slate-500 sm:text-sm">
                        /{selectedCycle === "YEARLY" ? "year" : "month"}
                      </span>
                      {showDiscount ? (
                        <span
                          className={`ml-auto inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            plan.code === "PRO"
                              ? "border border-orange-200/80 bg-orange-50 text-[#D9470A]"
                              : "border border-emerald-200/80 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {plan.annualSavingPercent}% OFF
                        </span>
                      ) : null}
                    </div>

                    {selectedCycle === "YEARLY" && monthly ? (
                      <p className="mt-1.5 text-xs font-medium text-slate-500">
                        Monthly option: {formatMoney(monthly.amount, monthly.currency)}/month
                      </p>
                    ) : selectedCycle === "MONTHLY" && yearly ? (
                      <p className="mt-1.5 text-xs font-medium text-slate-500">
                        Yearly option: {formatMoney(yearly.amount, yearly.currency)}/year
                      </p>
                    ) : null}
                  </motion.div>
                ) : (
                  <p className="text-2xl font-extrabold text-[#0F1B33]">Custom pricing</p>
                )}

                <div
                  className={`mt-3 flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                    trialAvailable
                      ? "border-emerald-200/80 bg-emerald-50/70 text-emerald-800"
                      : "border-slate-200/80 bg-white text-slate-700"
                  }`}
                >
                  {trialAvailable ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 flex-none text-emerald-600" />
                      <span>
                        <strong className="font-bold">{plan.trialDays}-day free trial</strong> · no card required to start
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 flex-none text-slate-400" />
                      <span>{selfServe ? "Payment required before operational access" : "Assisted commercial plan"}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <Stat label="Plants" value={plan.maxPlants ? `${plan.maxPlants}` : "Flexible"} icon={<Building2 className="h-4 w-4 text-[#D9470A]" />} />
                <Stat label="Users" value={plan.maxUsers ? `${plan.maxUsers}` : "Flexible"} icon={<Users className="h-4 w-4 text-[#D9470A]" />} />
              </div>

              {plan.features.length ? (
                <ul className="mt-5 flex-1 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  {plan.features.slice(0, 7).map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />
                      <span className="leading-5">{feature}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-5 flex-1 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                  Plan capabilities are shown from the approved BrickOps subscription catalogue.
                </div>
              )}

              <Link
                href={cta.href}
                className={`group mt-6 inline-flex min-h-[52px] items-center justify-center rounded-2xl px-5 text-sm font-bold transition-all ${
                  plan.isRecommended
                    ? "bg-[#E9500E] text-white shadow-md shadow-orange-500/20 hover:bg-orange-700 active:scale-[0.99]"
                    : "bg-[#0F1B33] text-white shadow-sm hover:bg-slate-900 active:scale-[0.99]"
                }`}
              >
                {cta.label}
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                Server-verified plan, price and trial
              </div>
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

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-white p-3 shadow-2xs">
      {icon}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-0.5 text-sm font-bold text-[#0F1B33]">{value}</p>
      </div>
    </div>
  );
}
