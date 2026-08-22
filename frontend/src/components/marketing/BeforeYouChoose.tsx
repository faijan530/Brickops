"use client";

import Link from "next/link";
import { ArrowRight, Check, Headphones, ShieldCheck, Zap } from "lucide-react";
import { motion } from "framer-motion";

export function BeforeYouChoose() {
  return (
    <section className="relative overflow-hidden border-y border-slate-200/80 bg-white py-16 sm:py-20 lg:py-24">
      {/* Background subtle warmth gradient */}
      <div 
        aria-hidden="true" 
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[500px] w-[900px] -translate-x-1/2 -translate-y-1/2 bg-gradient-to-tr from-amber-500/5 via-orange-500/5 to-emerald-500/5 blur-3xl opacity-70"
      />

      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#E9500E]" />
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#E9500E] sm:text-sm">
              Before you choose
            </p>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#E9500E]" />
          </div>
          <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
            Commercially simple. Operationally safe.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg sm:leading-relaxed">
            Transparent pricing, strong data controls and the freedom to explore before you commit.
          </p>
        </div>

        {/* Cards Grid */}
        <div className="mt-10 grid gap-6 md:grid-cols-3 items-stretch">
          {/* Card 1: Built for Trust */}
          <motion.article 
            whileHover={{ y: -4 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="flex flex-col justify-between rounded-[24px] border border-emerald-200/80 bg-gradient-to-b from-[#F2FAF5] via-white to-white p-6 sm:p-7 lg:p-8 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all duration-200"
          >
            <div>
              {/* Header Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200/80 bg-emerald-100/70 text-[#059669]">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <span className="rounded-full border border-emerald-200/80 bg-emerald-100/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Built for trust
                </span>
              </div>

              {/* Title & Body */}
              <h3 className="mt-6 text-xl font-bold tracking-tight text-[#0F1B33] sm:text-[22px]">
                Core controls stay fundamental
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                Tenant isolation, role-aware access and operational record integrity are built into BrickOps.
              </p>
            </div>

            {/* Trust Chips Footer */}
            <div className="mt-8 pt-4 border-t border-emerald-100/80">
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 shadow-2xs">
                  <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[2.5]" />
                  Secure by design
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 shadow-2xs">
                  <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[2.5]" />
                  Your data stays yours
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/70 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 shadow-2xs">
                  <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[2.5]" />
                  Built for scale
                </span>
              </div>
            </div>
          </motion.article>

          {/* Card 2: Demo Optional */}
          <motion.article 
            whileHover={{ y: -4 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="flex flex-col justify-between rounded-[24px] border border-orange-200/80 bg-gradient-to-b from-[#FFFBF7] via-white to-white p-6 sm:p-7 lg:p-8 shadow-xs hover:shadow-md hover:border-orange-300 transition-all duration-200"
          >
            <div>
              {/* Header Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-orange-200/80 bg-orange-100/70 text-[#E9500E]">
                  <Headphones className="h-6 w-6" />
                </div>
                <span className="rounded-full border border-orange-200/80 bg-orange-100/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D9470A]">
                  No obligation
                </span>
              </div>

              {/* Title & Body */}
              <h3 className="mt-6 text-xl font-bold tracking-tight text-[#0F1B33] sm:text-[22px]">
                A demo is optional
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                Use self-serve when the plan is clear, or book a walkthrough if you want help matching BrickOps to your plant workflow.
              </p>
            </div>

            {/* CTA Baseline Footer */}
            <div className="mt-8 pt-4 border-t border-orange-100/80">
              <Link 
                href="/book-demo" 
                className="group inline-flex items-center gap-1.5 text-sm font-bold text-[#E9500E] hover:text-[#D9470A] transition-colors"
              >
                <span>Book a Free Demo</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
              </Link>
            </div>
          </motion.article>

          {/* Card 3: Start Free */}
          <motion.article 
            whileHover={{ y: -4 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative flex flex-col justify-between overflow-hidden rounded-[24px] border border-[#1E3356] bg-gradient-to-b from-[#11213F] via-[#0D1930] to-[#091224] p-6 sm:p-7 lg:p-8 text-white shadow-lg shadow-[#0D1930]/15 hover:shadow-xl hover:border-slate-600 transition-all duration-200"
          >
            {/* Subtle background glow */}
            <div 
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -right-12 h-44 w-44 rounded-full bg-orange-500/10 blur-2xl"
            />

            <div>
              {/* Header Row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-orange-400/30 bg-orange-500/20 text-orange-400">
                  <Zap className="h-6 w-6 fill-orange-400/20" />
                </div>
                <span className="rounded-full border border-orange-400/30 bg-orange-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-300">
                  Start risk-free
                </span>
              </div>

              {/* Title & Body */}
              <h3 className="mt-6 text-xl font-bold tracking-tight text-white sm:text-[22px]">
                Use BrickOps FREE and upgrade later.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-[15px]">
                Create a ₹0 workspace without entering card details for the FREE plan.
              </p>
            </div>

            {/* CTA Button Footer */}
            <div className="mt-8 pt-4 border-t border-slate-700/60">
              <motion.div whileTap={{ scale: 0.98 }}>
                <Link 
                  href="#plans" 
                  className="group inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#E9500E] px-6 py-3 text-sm font-bold text-white shadow-md shadow-orange-950/40 hover:bg-[#D9470A] transition-all duration-150"
                >
                  <span>View Plans & Trials</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </motion.div>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
