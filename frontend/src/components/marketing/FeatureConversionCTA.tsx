"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Clock,
  Factory,
  FileText,
  Headphones,
  ShieldCheck,
  type LucideIcon
} from "lucide-react";
import type { PublicFeature } from "@/modules/marketing/public-content";

export interface TrustItem {
  icon: LucideIcon;
  title: string;
  subtitle: string;
}

const DEFAULT_TRUST_ITEMS: TrustItem[] = [
  {
    icon: ShieldCheck,
    title: "Secure & private",
    subtitle: "Your data stays safe."
  },
  {
    icon: Clock,
    title: "Based on your plan",
    subtitle: "Accurate trial details."
  },
  {
    icon: FileText,
    title: "No sensitive data",
    subtitle: "No lists or financials needed."
  },
  {
    icon: Headphones,
    title: "Guided by experts",
    subtitle: "See it, ask, decide."
  }
];

export interface FeatureConversionCTAProps {
  feature?: PublicFeature;
  eyebrow?: string;
  heading?: React.ReactNode;
  description?: string;
  plansHref?: string;
  demoHref?: string;
  trustItems?: TrustItem[];
}

export function FeatureConversionCTA({
  feature,
  eyebrow = "SEE IT WITH YOUR PLANT WORKFLOW",
  heading,
  description = "Trial availability and duration come from the current plan configuration. You do not need to share customer lists, financial records or detailed production data to request a walkthrough.",
  plansHref = "/pricing",
  demoHref = "/book-demo",
  trustItems = DEFAULT_TRUST_ITEMS
}: FeatureConversionCTAProps) {
  const defaultHeading = (
    <>
      Choose a paid plan trial or walk through
      <br className="hidden md:inline" /> this workflow in a{" "}
      <span className="text-[#E9500E]">focused demo.</span>
    </>
  );

  return (
    <section
      id="feature-conversion-cta"
      aria-labelledby="feature-conversion-cta-heading"
      className="relative bg-[#FBFAF7] py-8 sm:py-10 lg:py-12 overflow-hidden"
    >
      <div className="mx-auto w-full max-w-[1240px] px-3.5 sm:px-6 lg:px-8">
        {/* Main CTA Card Container */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: "easeOut" }}
          className="relative overflow-hidden rounded-[20px] xs:rounded-[24px] sm:rounded-[28px] border border-orange-200/80 bg-gradient-to-b from-[#FFFDF9] via-[#FFFFFF] to-[#FAF7F2] p-5 xs:p-6 sm:p-8 lg:p-10 xl:p-11 shadow-[0_4px_24px_rgba(233,80,14,0.04)] text-center"
        >
          {/* Decorative Subtle Orange Dotted Pattern - Top Left */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-2.5 sm:left-4 sm:top-4 -z-0 opacity-35 text-orange-400 select-none hidden xs:block"
            width="90"
            height="90"
            fill="currentColor"
            viewBox="0 0 90 90"
          >
            <pattern
              id="dot-pattern-tl"
              x="0"
              y="0"
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.3" />
            </pattern>
            <rect width="90" height="90" fill="url(#dot-pattern-tl)" />
          </svg>

          {/* Decorative Subtle Orange Dotted Pattern - Bottom Right */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 bottom-2.5 sm:right-4 sm:bottom-4 -z-0 opacity-35 text-orange-400 select-none hidden xs:block"
            width="90"
            height="90"
            fill="currentColor"
            viewBox="0 0 90 90"
          >
            <pattern
              id="dot-pattern-br"
              x="0"
              y="0"
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.3" />
            </pattern>
            <rect width="90" height="90" fill="url(#dot-pattern-br)" />
          </svg>

          {/* Background subtle radial warmth glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 -z-0 h-[300px] w-[560px] -translate-x-1/2 -translate-y-1/2 bg-radial from-orange-500/[0.04] via-amber-500/[0.02] to-transparent blur-2xl opacity-75"
          />

          {/* Content Wrapper */}
          <div className="relative z-10 mx-auto max-w-[880px] flex flex-col items-center">
            {/* Top Eyebrow / Label */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.05 }}
              className="inline-flex items-center justify-center gap-2 sm:gap-2.5"
            >
              <span
                aria-hidden="true"
                className="h-px w-4 xs:w-5 sm:w-8 bg-gradient-to-r from-transparent to-[#E9500E]/50"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/20 bg-orange-500/10 px-2.5 xs:px-3 sm:px-3.5 py-0.5 sm:py-1 text-[10.5px] xs:text-[11.5px] sm:text-xs font-bold uppercase tracking-[0.15em] sm:tracking-[0.17em] text-[#E9500E]">
                <Factory className="h-3 w-3 xs:h-3.5 xs:w-3.5 text-[#E9500E]" aria-hidden="true" />
                {eyebrow}
              </span>
              <span
                aria-hidden="true"
                className="h-px w-4 xs:w-5 sm:w-8 bg-gradient-to-l from-transparent to-[#E9500E]/50"
              />
            </motion.div>

            {/* Main CTA Heading */}
            <motion.h2
              id="feature-conversion-cta-heading"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.1 }}
              className="mt-3 sm:mt-3.5 text-xl xs:text-2xl sm:text-3xl lg:text-[36px] xl:text-[40px] font-extrabold tracking-[-0.03em] text-[#0F1B33] leading-[1.15] sm:leading-[1.12] max-w-[820px] mx-auto"
            >
              {heading ?? defaultHeading}
            </motion.h2>

            {/* Supporting Description */}
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.15 }}
              className="mt-2.5 sm:mt-3 text-xs xs:text-sm sm:text-[15px] lg:text-[15.5px] leading-relaxed text-slate-600 max-w-[680px] mx-auto"
            >
              {description}
            </motion.p>

            {/* Value / Trust Row */}
            <div className="mt-5 sm:mt-7 w-full max-w-[840px] mx-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-0 lg:divide-x lg:divide-slate-200/80">
                {trustItems.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.18 + idx * 0.04 }}
                      whileHover={{ y: -2, transition: { duration: 0.15 } }}
                      className="flex items-center justify-start sm:justify-center lg:justify-start xl:justify-center gap-2.5 xs:gap-3 lg:px-3 xl:px-4 py-1"
                    >
                      <div className="flex h-10 w-10 sm:h-11 sm:w-11 flex-none items-center justify-center rounded-xl border border-orange-100/90 bg-[#FFF5F0] text-[#E9500E] shadow-2xs">
                        <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5 stroke-[2]" aria-hidden="true" />
                      </div>
                      <div className="text-left min-w-0">
                        <h3 className="text-xs xs:text-[13.5px] sm:text-[14px] font-bold text-[#0F1B33] leading-snug">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-[11px] xs:text-xs sm:text-[12.5px] text-slate-500 leading-tight">
                          {item.subtitle}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* CTA Action Buttons */}
            <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 w-full max-w-[560px] mx-auto">
              {/* Primary CTA: View Plans & Trials */}
              <motion.div
                whileHover={{ y: -2, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                className="w-full sm:w-[260px]"
              >
                <Link
                  href={plansHref}
                  className="group flex min-h-[50px] sm:min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl sm:rounded-2xl bg-[#E9500E] px-5 py-3 text-sm sm:text-base font-bold text-white shadow-md shadow-[#E9500E]/20 hover:bg-[#D9470A] hover:shadow-lg hover:shadow-[#E9500E]/30 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                >
                  <span>View Plans &amp; Trials</span>
                  <ArrowRight
                    className="h-4 w-4 sm:h-4.5 sm:w-4.5 flex-none transition-transform duration-150 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </motion.div>

              {/* Secondary CTA: Book Free Demo */}
              <motion.div
                whileHover={{ y: -2, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                className="w-full sm:w-[260px]"
              >
                <Link
                  href={demoHref}
                  className="group flex min-h-[50px] sm:min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl sm:rounded-2xl border border-slate-300/90 bg-white px-5 py-3 text-sm sm:text-base font-bold text-[#0F1B33] shadow-2xs hover:border-[#0F1B33]/30 hover:bg-slate-50 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
                >
                  <span>Book Free Demo</span>
                  <ArrowRight
                    className="h-4 w-4 sm:h-4.5 sm:w-4.5 flex-none text-[#0F1B33] transition-transform duration-150 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </motion.div>
            </div>

            {/* Bottom Reassurance / Privacy Strip */}
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.36 }}
              className="mt-4 sm:mt-5 flex items-center justify-center gap-2 rounded-xl sm:rounded-full border border-orange-200/60 bg-[#FFF6F0]/90 px-3.5 sm:px-5 py-2 sm:py-2.5 max-w-[660px] w-full mx-auto shadow-2xs text-center"
            >
              <ShieldCheck
                className="h-3.5 w-3.5 sm:h-4 sm:w-4 flex-none text-[#E9500E]"
                aria-hidden="true"
              />
              <span className="text-[11.5px] xs:text-xs sm:text-[13px] font-medium text-slate-600 leading-snug">
                We respect your privacy. No spam, no pressure — just the information you need.
              </span>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default FeatureConversionCTA;
