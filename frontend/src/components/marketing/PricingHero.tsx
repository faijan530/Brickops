"use client";

import { CheckCircle2, CreditCard, Gift, ShieldCheck, Sparkles, TrendingUp } from "lucide-react";

export function PricingHero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#FAF9F6] via-[#F6F5F0] to-[#FAF9F6] pt-6 pb-4 sm:pt-8 sm:pb-6 border-b border-slate-200/60">
      {/* Subtle ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-[600px] rounded-full bg-gradient-to-r from-orange-200/20 via-amber-200/20 to-emerald-200/15 blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-[1280px] px-3.5 sm:px-6 lg:px-8 text-center">
        {/* Eyebrow badge */}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.14em] text-[#D9470A] shadow-2xs">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#E9500E] text-[9px] font-black text-white">
            ₹
          </span>
          <span>PLANS & PRICING</span>
        </div>

        {/* Short, clear headline */}
        <h1 className="mt-2.5 text-2xl font-black tracking-[-0.035em] text-[#0F1B33] sm:text-3xl lg:text-4xl">
          Choose the Right Plan for Your Plant
        </h1>

        {/* Short supporting subtitle */}
        <p className="mx-auto mt-2 max-w-2xl text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
          Transparent pricing tailored for brick & block manufacturers. Start with a free trial — no credit card required.
        </p>

        {/* Simple trust pills row */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-xs font-bold text-slate-700">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/90 px-3 py-1 shadow-2xs">
            <Gift className="h-3.5 w-3.5 text-[#E9500E]" />
            <span>Free trial on all plans</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/90 px-3 py-1 shadow-2xs">
            <CreditCard className="h-3.5 w-3.5 text-emerald-600" />
            <span>No credit card needed</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200/90 px-3 py-1 shadow-2xs">
            <TrendingUp className="h-3.5 w-3.5 text-blue-600" />
            <span>Upgrade or cancel anytime</span>
          </span>
        </div>
      </div>
    </section>
  );
}
