"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Building2, CheckCircle2, CreditCard, Percent, Shield, ShieldCheck, Sparkles, Star, Users } from "lucide-react";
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
      <div className="mx-auto w-full max-w-[1360px] rounded-[28px] border border-[#EAE6DE] bg-[#FAF9F5] p-6 sm:p-8 lg:p-10 shadow-xs">
        <div aria-label="Loading pricing" className={`grid gap-6 ${preview ? "mx-auto max-w-4xl md:grid-cols-2" : "md:grid-cols-3"}`}>
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-[520px] animate-pulse rounded-[24px] border border-slate-200/80 bg-white/70" />
          ))}
        </div>
      </div>
    );
  }

  if (state === "fallback") {
    return (
      <div className="mx-auto w-full max-w-[1360px] rounded-[28px] border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-slate-50 p-6 shadow-xs sm:p-8">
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
    <div className="mx-auto w-full max-w-[1360px] rounded-2xl sm:rounded-[28px] border-0 sm:border sm:border-[#EAE6DE] bg-transparent sm:bg-[#FAF9F5] p-0 sm:p-7 lg:p-9 shadow-none sm:shadow-xs">
      {/* Top Header & Billing Selector Row */}
      <div className="mb-5 sm:mb-7 flex flex-col items-start justify-between gap-3.5 sm:flex-row sm:items-center bg-[#FAF9F5] sm:bg-transparent p-4 sm:p-0 rounded-2xl sm:rounded-none border sm:border-0 border-[#EAE6DE]/80 shadow-xs sm:shadow-none">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#0F1B33]">
            Choose how you want to pay
          </h2>
          {bestAnnualSaving > 0 ? (
            <span className="inline-flex items-center rounded-full border border-[#BBF7D0] bg-[#E8F7ED] px-3 py-1 text-xs font-bold text-[#16A34A]">
              Save {bestAnnualSaving}% with yearly
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end sm:justify-start">
          {/* Handwritten Annotation Callout */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
            <span className="font-medium italic tracking-tight" style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif, 'Comic Sans MS'" }}>
              Get 2 months free
            </span>
            <svg width="24" height="12" viewBox="0 0 24 12" fill="none" className="text-[#16A34A]">
              <path d="M1 3C7 1 15 2 20 8M20 8L15 7M20 8L21 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>

          {/* Segmented Control */}
          <div
            className="relative inline-flex h-11 w-full sm:w-auto items-center justify-center rounded-full border border-slate-200/80 bg-[#F1F3F5] p-1 shadow-inner"
            role="group"
            aria-label="Billing cycle"
          >
            <button
              type="button"
              aria-pressed={cycle === "MONTHLY"}
              className={`relative z-10 flex-1 sm:flex-initial inline-flex h-9 items-center justify-center rounded-full px-5 text-xs sm:text-sm font-bold transition-colors ${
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
              className={`relative z-10 flex-1 sm:flex-initial inline-flex h-9 items-center justify-center rounded-full px-5 text-xs sm:text-sm font-bold transition-colors ${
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
      </div>

      {/* Pricing Cards Grid */}
      <div className={`grid gap-5 sm:gap-6 ${preview ? "mx-auto max-w-4xl md:grid-cols-2" : "grid-cols-1 md:grid-cols-3"}`}>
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

          // Theme configuration per plan code
          const isPro = plan.code === "PRO" || plan.isRecommended;
          const isMulti = plan.code === "MULTI_PLANT";

          const accentTextColor = isPro
            ? "text-[#E9500E]"
            : isMulti
            ? "text-[#2563EB]"
            : "text-[#16A34A]";

          const accentBgColor = isPro
            ? "bg-[#FFF4ED]"
            : isMulti
            ? "bg-[#EFF6FF]"
            : "bg-[#E8F7ED]";

          const altOptionStyle = isPro
            ? "border-[#FFEDD5] bg-[#FFF4ED] text-[#D97706]"
            : "border-[#DBEAFE] bg-[#F0F6FF] text-[#2563EB]";

          return (
            <article
              key={plan.id}
              className={`relative flex h-full flex-col justify-between overflow-hidden rounded-[24px] bg-white p-4 xs:p-5 sm:p-6 lg:p-7 transition-all duration-300 ${
                isPro
                  ? "border-2 border-[#E9500E] shadow-[0_12px_36px_rgba(233,80,14,0.12)] hover:shadow-[0_18px_44px_rgba(233,80,14,0.18)]"
                  : "border border-slate-200/80 shadow-[0_4px_25px_rgba(15,27,51,0.04)] hover:shadow-[0_12px_32px_rgba(15,27,51,0.08)]"
              }`}
            >
              {/* Most Popular Ribbon for Pro Card */}
              {isPro ? (
                <div className="absolute top-0 right-0 z-10">
                  <span className="inline-flex items-center gap-1 rounded-bl-xl rounded-tr-[22px] bg-[#E9500E] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-xs">
                    <Star className="h-3 w-3 fill-white text-white" />
                    Most Popular
                  </span>
                </div>
              ) : null}

              <div>
                {/* Plan Header */}
                <div className={isPro ? "pr-24" : ""}>
                  <p className={`text-xs font-extrabold uppercase tracking-[0.20em] ${accentTextColor}`}>
                    {plan.name}
                  </p>
                  <h3 className="mt-2 min-h-[40px] sm:min-h-[44px] text-base sm:text-lg font-bold leading-snug sm:leading-6 text-[#0F1B33]">
                    {bestFor[plan.code] ?? "Flexible BrickOps operations"}
                  </h3>
                </div>

                <div className="my-3.5 sm:my-4 h-px w-full bg-slate-100" />

                {/* Price Display */}
                <div>
                  {fallbackPrice ? (
                    <motion.div key={cycle} initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                      {/* Struck-through original annual price */}
                      <div className="min-h-[20px] sm:min-h-[22px]">
                        {selectedCycle === "YEARLY" && originalAnnualAmount && originalAnnualAmount > fallbackPrice.amount ? (
                          <span className="text-xs sm:text-sm font-semibold text-slate-400 line-through">
                            {formatMoney(originalAnnualAmount, fallbackPrice.currency)}
                          </span>
                        ) : null}
                      </div>

                      {/* Main Price & Discount Pill */}
                      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl xs:text-3xl font-extrabold tracking-tight text-[#0F1B33] sm:text-4xl lg:text-[42px]">
                            {formatMoney(fallbackPrice.amount, fallbackPrice.currency)}
                          </span>
                          <span className="text-xs font-bold text-slate-500 sm:text-sm">
                            /{selectedCycle === "YEARLY" ? "year" : "month"}
                          </span>
                        </div>
                        {showDiscount ? (
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              isPro
                                ? "border border-[#FFEDD5] bg-[#FFF4ED] text-[#E9500E]"
                                : "border border-[#C6F6D5] bg-[#E8F7ED] text-[#16A34A]"
                            }`}
                          >
                            {plan.annualSavingPercent}% OFF
                          </span>
                        ) : null}
                      </div>

                      {/* Alternative Billing Option Badge */}
                      <div className={`mt-3 flex min-h-[40px] sm:min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-[11.5px] sm:text-xs font-semibold leading-tight ${altOptionStyle}`}>
                        <Shield className="h-4 w-4 flex-none" />
                        <span>
                          {selectedCycle === "YEARLY" && monthly
                            ? `Monthly option: ${formatMoney(monthly.amount, monthly.currency)}/month`
                            : selectedCycle === "MONTHLY" && yearly
                            ? `Yearly option: ${formatMoney(yearly.amount, yearly.currency)}/year`
                            : `Flexible cycle option available`}
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <p className="text-xl sm:text-2xl font-extrabold text-[#0F1B33]">Custom pricing</p>
                  )}

                  {/* Payment / Trial Status Box */}
                  <div
                    className={`mt-2.5 sm:mt-3 flex min-h-[40px] sm:min-h-[44px] items-center gap-2 sm:gap-2.5 rounded-xl border px-3 py-2 sm:px-3.5 sm:py-2.5 text-[11.5px] sm:text-xs font-medium leading-tight ${
                      trialAvailable
                        ? "border-[#DCFCE7] bg-[#F0FDF4] text-[#0F1B33]"
                        : "border-[#DCFCE7] bg-[#F0FDF4] text-[#0F1B33]"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 sm:h-4.5 sm:w-4.5 flex-none text-[#16A34A]" />
                    <span>
                      {trialAvailable ? (
                        <>
                          <strong className="font-bold text-[#0F1B33]">{plan.trialDays}-day free trial</strong> · no card required to start
                        </>
                      ) : selfServe ? (
                        "Payment required before operational access"
                      ) : (
                        "Assisted commercial plan"
                      )}
                    </span>
                  </div>
                </div>

                <div className="my-3.5 sm:my-4 h-px w-full bg-slate-100" />

                {/* Metadata Row: Plants + Users (Responsive tight flex alignment) */}
                <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 xs:p-3 sm:p-3.5">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                    <div className={`flex h-8 w-8 sm:h-9 sm:w-9 flex-none items-center justify-center rounded-xl ${accentBgColor}`}>
                      <Building2 className={`h-4 w-4 sm:h-4.5 sm:w-4.5 ${accentTextColor}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9.5px] xs:text-[10px] font-bold uppercase tracking-wider text-slate-400">PLANTS</p>
                      <p className="text-xs xs:text-sm font-extrabold text-[#0F1B33] truncate">
                        {plan.maxPlants ? `${plan.maxPlants}${plan.code === "MULTI_PLANT" ? "+" : ""}` : "Flexible"}
                      </p>
                    </div>
                  </div>

                  <div className="h-7 sm:h-8 w-px bg-slate-200/80 mx-1.5 sm:mx-2 shrink-0" />

                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 justify-start">
                    <div className={`flex h-8 w-8 sm:h-9 sm:w-9 flex-none items-center justify-center rounded-xl ${accentBgColor}`}>
                      <Users className={`h-4 w-4 sm:h-4.5 sm:w-4.5 ${accentTextColor}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9.5px] xs:text-[10px] font-bold uppercase tracking-wider text-slate-400">USERS</p>
                      <p className="text-xs xs:text-sm font-extrabold text-[#0F1B33] truncate">
                        {plan.maxUsers ? `${plan.maxUsers}` : "Flexible"}
                      </p>
                    </div>
                  </div>
                </div>

                {plan.features && plan.features.length > 0 ? (
                  <ul className="mt-3.5 space-y-2 border-t border-slate-100 pt-3">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm font-medium text-slate-700">
                        <CheckCircle2 className={`h-4 w-4 flex-none mt-0.5 ${accentTextColor}`} />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {/* Bottom Actions */}
              <div className="mt-5 sm:mt-6">
                <Link
                  href={cta.href}
                  className={`group flex min-h-[48px] sm:min-h-[54px] w-full items-center justify-center gap-2 rounded-xl px-4 sm:px-5 text-sm sm:text-base font-bold transition-all ${
                    isPro
                      ? "bg-[#E9500E] text-white shadow-md shadow-orange-500/20 hover:bg-[#d44309] active:scale-[0.98]"
                      : "bg-[#0A1629] text-white shadow-sm hover:bg-slate-900 active:scale-[0.98]"
                  }`}
                >
                  {cta.label}
                  <ArrowRight className="h-4 w-4 sm:h-4.5 sm:w-4.5 transition-transform group-hover:translate-x-1" />
                </Link>

                <div className="mt-2.5 sm:mt-3 flex items-center justify-center gap-1.5 text-[11px] sm:text-[12px] font-medium text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400 shrink-0" />
                  <span>Server-verified plan, price and trial</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom Trust Strip */}
      <div className="mt-8 rounded-[22px] border border-slate-200/80 bg-white p-5 sm:p-6 lg:p-7 shadow-xs">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/70">
          <div className="flex items-center gap-3.5 pt-3 sm:pt-0 sm:px-4 first:pl-0 first:pt-0">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[#E8F7ED] text-[#16A34A]">
              <ShieldCheck className="h-5.5 w-5.5" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#0F1B33] leading-snug">
              Plant data stays secure and isolated
            </p>
          </div>

          <div className="flex items-center gap-3.5 pt-4 sm:pt-0 sm:px-4">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[#E8F7ED] text-[#16A34A]">
              <CreditCard className="h-5.5 w-5.5" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#0F1B33] leading-snug">
              No card required to start
            </p>
          </div>

          <div className="flex items-center gap-3.5 pt-4 sm:pt-0 sm:px-4">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[#E8F7ED] text-[#16A34A]">
              <ArrowUpRight className="h-5.5 w-5.5" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#0F1B33] leading-snug">
              Upgrade or cancel anytime
            </p>
          </div>

          <div className="flex items-center gap-3.5 pt-4 sm:pt-0 sm:px-4">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[#E8F7ED] text-[#16A34A]">
              <Percent className="h-5.5 w-5.5" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#0F1B33] leading-snug">
              Transparent pricing no hidden costs
            </p>
          </div>
        </div>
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

export default PublicPricing;


