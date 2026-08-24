"use client";

import { motion } from "framer-motion";
import { Blocks, type LucideIcon } from "lucide-react";
import type { PublicFeature, FeatureCapabilityItem } from "@/modules/marketing/public-content";
import { getCapabilityIcon } from "./FeatureDetailHero";

export interface KeyCapabilitiesSectionProps {
  feature: PublicFeature;
}

export function KeyCapabilitiesSection({ feature }: KeyCapabilitiesSectionProps) {
  const capabilities = feature.capabilities;

  return (
    <section
      id="key-capabilities"
      aria-labelledby="key-capabilities-heading"
      className="border-t border-slate-200/80 bg-[#FAF9F6] py-10 sm:py-12 lg:py-14 overflow-hidden"
    >
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Section Header with entrance motion */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: "easeOut" }}
          className="max-w-[540px] lg:max-w-[580px]"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E9500E]">
            KEY CAPABILITIES
          </p>
          <h2
            id="key-capabilities-heading"
            className="mt-2 text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-[-0.03em] text-[#0F1B33] leading-tight"
          >
            What you can manage in this <span className="text-[#E9500E]">BrickOps</span> workflow.
          </h2>
          <p className="mt-2 sm:mt-2.5 max-w-[500px] text-xs sm:text-[14.5px] leading-relaxed text-slate-600">
            Everything you need to run your brick plant — connected, accurate and easy to manage.
          </p>
        </motion.div>

        {/* Compact Capability Cards Grid with Staggered Entrance */}
        <div className="mt-6 sm:mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 sm:gap-3.5 lg:gap-4">
          {capabilities.map((item: FeatureCapabilityItem | string, index: number) => {
            const title = typeof item === "string" ? item : item.title;
            const description = typeof item === "string" ? "" : item.description;
            const CapIcon: LucideIcon = getCapabilityIcon(title);
            const formattedIndex = String(index + 1).padStart(2, "0");

            return (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: 0.35,
                  delay: Math.min(0.06 + index * 0.03, 0.3),
                  ease: "easeOut"
                }}
                whileHover={{ y: -2, transition: { duration: 0.16 } }}
                whileTap={{ scale: 0.99 }}
                className="group relative flex min-h-[105px] sm:min-h-[112px] items-start gap-3 sm:gap-3.5 rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4.5 shadow-[0_2px_8px_rgba(15,27,51,0.02)] transition-shadow duration-200 hover:border-slate-300 hover:shadow-[0_6px_18px_rgba(15,27,51,0.05)] cursor-default"
              >
                {/* Left Icon Badge */}
                <div className="flex h-10 w-10 sm:h-11 sm:w-11 flex-none items-center justify-center rounded-lg sm:rounded-xl border border-emerald-200/80 bg-emerald-50/70 text-emerald-600 transition-transform duration-200 group-hover:scale-105">
                  <CapIcon className="h-5 w-5 stroke-[1.8]" aria-hidden="true" />
                </div>

                {/* Card Content */}
                <div className="min-w-0 flex-1 pr-5 sm:pr-6">
                  <h3 className="text-[14px] sm:text-[15px] font-bold leading-snug tracking-[-0.015em] text-[#0F1B33] group-hover:text-[#0B1527] transition-colors">
                    {title}
                  </h3>
                  {description ? (
                    <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-slate-500">
                      {description}
                    </p>
                  ) : null}
                </div>

                {/* Card Number */}
                <span
                  aria-hidden="true"
                  className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 text-[11px] sm:text-xs font-semibold text-slate-400 font-mono select-none"
                >
                  {formattedIndex}
                </span>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom Supporting Note with motion */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.25 }}
          className="mt-7 sm:mt-9 flex items-center justify-center gap-2 text-center text-xs sm:text-[13px] font-medium text-slate-600 px-2"
        >
          <Blocks className="h-4 w-4 flex-none text-[#E9500E]" aria-hidden="true" />
          <span>
            Explore each capability in detail and see how <strong className="font-semibold text-[#E9500E]">BrickOps</strong> keeps everything connected.
          </span>
        </motion.div>
      </div>
    </section>
  );
}

export default KeyCapabilitiesSection;



