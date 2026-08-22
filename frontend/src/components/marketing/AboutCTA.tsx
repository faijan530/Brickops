"use client";

import Link from "next/link";
import { ArrowRight, Boxes, CheckCircle2, Presentation } from "lucide-react";
import { motion } from "framer-motion";

export function AboutCTA() {
  return (
    <section id="about-cta" className="relative bg-[#FBFAF7] py-10 sm:py-14 lg:py-16">
      <div className="mx-auto w-full max-w-[1240px] px-3.5 sm:px-6 lg:px-8">
        {/* Main CTA Card Container */}
        <div className="relative overflow-hidden rounded-[20px] xs:rounded-[24px] sm:rounded-[28px] border border-slate-200/80 bg-white p-5 xs:p-6 sm:p-8 lg:p-10 xl:p-12 shadow-[0_4px_24px_rgba(15,27,51,0.03)]">
          {/* Grid Layout: Balanced 53% / 47% on Desktop (>1024px), Clean Stack on Tablet & Mobile */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8 lg:gap-10 xl:gap-14">
            {/* Left Column (~53% on desktop) */}
            <div className="flex flex-col justify-center w-full lg:w-[52%] xl:w-[53%] flex-none">
              {/* Brand Eyebrow */}
              <div className="flex items-center gap-2.5 sm:gap-3">
                <Boxes className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-600 flex-none" />
                <span className="text-xs sm:text-[13.5px] font-extrabold uppercase tracking-[0.16em] text-slate-500">
                  BrickOps by JASIQ Labs
                </span>
              </div>

              {/* Headline */}
              <h2 className="mt-3.5 sm:mt-4 text-2xl xs:text-3xl sm:text-4xl lg:text-[42px] xl:text-[46px] font-extrabold tracking-[-0.035em] text-[#0F1B33] leading-[1.14] sm:leading-[1.12] lg:leading-[1.10] max-w-[520px]">
                Built for the way
                <br className="hidden sm:inline" />{" "}
                brick plants operate.
              </h2>

              {/* Orange Divider */}
              <div
                aria-hidden="true"
                className="mt-3 sm:mt-3.5 h-[2.5px] w-12 sm:w-14 rounded-full bg-[#E9500E]"
              />

              {/* Description Copy */}
              <p className="mt-3 sm:mt-3.5 max-w-[500px] text-sm sm:text-base lg:text-[16.5px] leading-relaxed text-slate-600">
                BrickOps by JASIQ Labs develops and supports BrickOps so factory teams can run with confidence and clarity.
              </p>
            </div>

            {/* Desktop Vertical Center Divider */}
            <div
              aria-hidden="true"
              className="hidden lg:block w-px self-stretch bg-slate-200/80 my-2"
            />

            {/* Right Column (~47% on desktop) */}
            <div className="flex flex-col justify-center w-full lg:max-w-[460px] xl:max-w-[480px] pt-6 border-t border-slate-200/80 lg:border-t-0 lg:pt-0">
              {/* Compact Header: Icon Surface + Intro Copy */}
              <div className="flex items-start gap-3.5 sm:gap-4">
                <div className="flex h-11 w-11 sm:h-12 sm:w-12 flex-none items-center justify-center rounded-xl sm:rounded-[14px] border border-orange-100/90 bg-[#FFF5F0] text-[#E9500E] shadow-2xs">
                  <Presentation className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-[22px] font-bold text-[#0F1B33] tracking-[-0.02em] leading-snug">
                    See the product
                  </h3>
                  <p className="mt-1 text-xs sm:text-[14.5px] leading-relaxed text-slate-600">
                    Explore key workflows or start with a focused demo of BrickOps.
                  </p>
                </div>
              </div>

              {/* CTA Action Buttons */}
              <div className="mt-5 sm:mt-6 flex flex-col gap-3 sm:gap-3.5 w-full">
                {/* Primary CTA: Explore Features */}
                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    href="/features"
                    className="group flex min-h-[52px] sm:min-h-[56px] w-full items-center justify-between gap-3 rounded-xl bg-[#E9500E] px-5 sm:px-6 py-3 text-sm sm:text-base font-bold text-white shadow-md shadow-[#E9500E]/20 hover:bg-[#D9470A] hover:shadow-lg hover:shadow-[#E9500E]/30 transition-all duration-150"
                  >
                    <span>Explore Features</span>
                    <ArrowRight className="h-4 w-4 sm:h-4.5 sm:w-4.5 flex-none transition-transform duration-150 group-hover:translate-x-1" />
                  </Link>
                </motion.div>

                {/* Secondary CTA: Book a Free Demo */}
                <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                  <Link
                    href="/book-demo"
                    className="group flex min-h-[52px] sm:min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border border-slate-300/90 bg-white px-5 sm:px-6 py-3 text-sm sm:text-base font-bold text-[#0F1B33] shadow-2xs hover:border-[#0F1B33]/30 hover:bg-slate-50 transition-all duration-150"
                  >
                    <span>Book a Free Demo</span>
                    <ArrowRight className="h-4 w-4 sm:h-4.5 sm:w-4.5 flex-none text-[#0F1B33] transition-transform duration-150 group-hover:translate-x-1" />
                  </Link>
                </motion.div>
              </div>

              {/* Trust Subtext */}
              <div className="mt-3.5 sm:mt-4 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 flex-none text-emerald-600" />
                <span className="text-xs sm:text-[13.5px] font-medium text-slate-500">
                  No commitment. No card required.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
