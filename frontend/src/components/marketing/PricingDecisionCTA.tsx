"use client";

import Link from "next/link";
import { 
  Headphones, 
  Rocket, 
  Calendar, 
  ArrowRight, 
  ShieldCheck, 
  Target, 
  Clock, 
  CheckCircle2 
} from "lucide-react";
import { motion } from "framer-motion";

export function PricingDecisionCTA() {
  return (
    <section className="relative bg-[#FBFAF7] py-8 sm:py-14 lg:py-16">
      <div className="mx-auto w-full max-w-[1140px] px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="relative overflow-hidden rounded-[22px] xs:rounded-[28px] border border-amber-900/10 bg-gradient-to-b from-[#FFFFFF] via-[#FFFDF9] to-[#FAF6F0] p-4 xs:p-6 sm:p-10 lg:p-12 shadow-lg shadow-amber-950/[0.03]"
        >
          {/* Background subtle warmth gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -z-0 h-[380px] w-[650px] -translate-x-1/2 -translate-y-1/2 bg-radial from-orange-500/5 via-amber-500/5 to-transparent blur-3xl opacity-70"
          />

          {/* Decorative Factory Line Art Illustration (Left) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-2 -left-4 -z-0 opacity-[0.06] text-[#0F1B33] hidden sm:block select-none"
          >
            <svg width="260" height="130" viewBox="0 0 260 130" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M10 130V65L50 85V65L90 85V45L140 75V25H160V130" />
              <path d="M160 130V10H185V130" />
              <path d="M145 20C155 10 160 5 170 0" strokeDasharray="3 3" />
              <line x1="20" y1="95" x2="40" y2="95" />
              <line x1="60" y1="95" x2="80" y2="95" />
              <line x1="100" y1="95" x2="120" y2="95" />
            </svg>
          </div>

          {/* Decorative Factory Line Art Illustration (Right) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-2 -right-4 -z-0 opacity-[0.06] text-[#0F1B33] hidden sm:block select-none"
          >
            <svg width="260" height="130" viewBox="0 0 260 130" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M250 130V65L210 85V65L170 85V45L120 75V25H100V130" />
              <path d="M100 130V10H75V130" />
              <path d="M115 20C105 10 100 5 90 0" strokeDasharray="3 3" />
              <line x1="240" y1="95" x2="220" y2="95" />
              <line x1="200" y1="95" x2="180" y2="95" />
              <line x1="160" y1="95" x2="140" y2="95" />
            </svg>
          </div>

          {/* Content Wrapper */}
          <div className="relative z-10 mx-auto max-w-4xl text-center">
            {/* Eyebrow Badge */}
            <div className="inline-flex items-center justify-center gap-2 xs:gap-2.5">
              <span className="h-px w-4 xs:w-6 sm:w-10 bg-gradient-to-r from-transparent to-[#E9500E]/50" />
              <span className="inline-flex items-center gap-1.5 xs:gap-2 rounded-full border border-orange-500/20 bg-orange-500/10 px-3 xs:px-3.5 py-1 text-[10.5px] xs:text-xs font-bold uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#E9500E]">
                <Headphones className="h-3 w-3 xs:h-3.5 xs:w-3.5 text-[#E9500E]" />
                Need help deciding?
              </span>
              <span className="h-px w-4 xs:w-6 sm:w-10 bg-gradient-to-l from-transparent to-[#E9500E]/50" />
            </div>

            {/* Headline */}
            <h2 className="mt-4 text-[20px] xs:text-2xl font-extrabold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Show us how your plant works.<br className="hidden sm:inline" />{" "}
              We can focus the demo on the{" "}
              <span className="text-[#E9500E]">right workflows.</span>
            </h2>

            {/* Supporting Copy */}
            <p className="mt-3 mx-auto max-w-[640px] text-sm xs:text-base leading-relaxed text-slate-600 sm:text-lg sm:leading-relaxed">
              Our experts will understand your processes and tailor the demo to what matters most for your factory.
            </p>

            {/* CTA Buttons */}
            <div className="mt-6 sm:mt-7 flex flex-col items-stretch justify-center gap-3.5 sm:flex-row sm:items-center sm:gap-4 max-w-lg mx-auto">
              {/* Primary CTA: Start Free */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto sm:flex-1">
                <Link
                  href="#plans"
                  className="group flex min-h-[54px] sm:min-h-[58px] w-full items-center justify-between gap-2.5 xs:gap-3 rounded-2xl bg-[#E9500E] px-3.5 xs:px-5 py-2.5 text-left shadow-md shadow-[#E9500E]/25 hover:bg-[#D9470A] hover:shadow-lg hover:shadow-[#E9500E]/35 transition-all duration-150"
                >
                  <div className="flex items-center gap-2.5 xs:gap-3 min-w-0">
                    <div className="flex h-8.5 w-8.5 xs:h-9 xs:w-9 items-center justify-center rounded-xl bg-white/20 text-white shrink-0">
                      <Rocket className="h-4 w-4 xs:h-4.5 xs:w-4.5" />
                    </div>
                    <div className="text-left min-w-0">
                      <div className="text-sm xs:text-base font-bold text-white leading-tight truncate">View Plans & Trials</div>
                      <div className="text-[11px] xs:text-[12px] font-medium text-orange-100/90 leading-tight">No card required</div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-white shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </motion.div>

              {/* Secondary CTA: Book Demo */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto sm:flex-1">
                <Link
                  href="/book-demo"
                  className="group flex min-h-[54px] sm:min-h-[58px] w-full items-center justify-between gap-2.5 xs:gap-3 rounded-2xl border border-slate-300/90 bg-white px-3.5 xs:px-5 py-2.5 text-left shadow-2xs hover:border-[#0F1B33]/30 hover:bg-slate-50 transition-all duration-150"
                >
                  <div className="flex items-center gap-2.5 xs:gap-3 min-w-0">
                    <div className="flex h-8.5 w-8.5 xs:h-9 xs:w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-100 text-[#0F1B33] shrink-0">
                      <Calendar className="h-4 w-4 xs:h-4.5 xs:w-4.5" />
                    </div>
                    <div className="text-left min-w-0">
                      <div className="text-sm xs:text-base font-bold text-[#0F1B33] leading-tight truncate">Book Demo</div>
                      <div className="text-[11px] xs:text-[12px] font-medium text-slate-500 leading-tight">Personalized walkthrough</div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#0F1B33] shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
                </Link>
              </motion.div>
            </div>

            {/* Bottom Integrated Benefit Row */}
            <div className="mt-8 sm:mt-9 pt-5 sm:pt-6 border-t border-slate-200/70 w-full">
              <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-0 lg:divide-x lg:divide-slate-200/70">
                <div className="flex items-center justify-center gap-2 xs:gap-2.5 px-2">
                  <div className="flex h-7.5 w-7.5 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-orange-500/10 text-[#E9500E] shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-700">Understand your workflows</span>
                </div>

                <div className="flex items-center justify-center gap-2 xs:gap-2.5 px-2">
                  <div className="flex h-7.5 w-7.5 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-orange-500/10 text-[#E9500E] shrink-0">
                    <Target className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-700">Demo what's relevant</span>
                </div>

                <div className="flex items-center justify-center gap-2 xs:gap-2.5 px-2">
                  <div className="flex h-7.5 w-7.5 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-orange-500/10 text-[#E9500E] shrink-0">
                    <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-700">Save time & resources</span>
                </div>

                <div className="flex items-center justify-center gap-2 xs:gap-2.5 px-2">
                  <div className="flex h-7.5 w-7.5 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-orange-500/10 text-[#E9500E] shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-700">Make the right decision</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
