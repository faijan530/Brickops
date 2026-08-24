"use client";

import { motion } from "framer-motion";
import {
  Building2,
  FileText,
  History,
  RotateCcw,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";

const flow = [
  {
    step: "01",
    title: "Recorded transaction",
    text: "Important stock and financial movements are captured in structured records.",
    icon: FileText,
    accent: "orange",
  },
  {
    step: "02",
    title: "History retained",
    text: "Transaction history remains available instead of relying on overwritten balances.",
    icon: History,
    accent: "emerald",
  },
  {
    step: "03",
    title: "Controlled correction",
    text: "Supported posted flows are corrected through reversals instead of silent rewrites.",
    icon: RotateCcw,
    accent: "blue",
  },
  {
    step: "04",
    title: "Traceable result",
    text: "The current position can be reviewed together with the history behind it.",
    icon: ShieldCheck,
    accent: "amber",
  },
] as const;

const stepStyles = {
  orange: {
    iconBg: "bg-[#FFEFE6] text-[#E9500E]",
    stepText: "text-[#E9500E]",
  },
  emerald: {
    iconBg: "bg-[#E6F7F0] text-[#059669]",
    stepText: "text-[#059669]",
  },
  blue: {
    iconBg: "bg-[#EBF2FE] text-[#2563EB]",
    stepText: "text-[#2563EB]",
  },
  amber: {
    iconBg: "bg-[#FEF6E6] text-[#D97706]",
    stepText: "text-[#D97706]",
  },
} as const;

const pillars = [
  {
    label: "Structured records",
    icon: FileText,
    iconBg: "bg-[#FFEFE6] text-[#E9500E]",
  },
  {
    label: "Plant context",
    icon: Building2,
    iconBg: "bg-[#E6F7F0] text-[#059669]",
  },
  {
    label: "Role-aware access",
    icon: UserRoundCheck,
    iconBg: "bg-[#EBF2FE] text-[#2563EB]",
  },
  {
    label: "Controlled reversals",
    icon: RotateCcw,
    iconBg: "bg-[#FEF6E6] text-[#D97706]",
  },
] as const;

export function RecordTrust() {
  return (
    <section
      id="records-you-can-trust"
      className="relative overflow-hidden bg-[#FAF8F5] py-16 sm:py-20 lg:py-24"
    >
      {/* Background Decorative Rings (Top-Left) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 -top-20 h-96 w-96 rounded-full border border-orange-200/30 bg-radial from-orange-100/20 via-transparent to-transparent opacity-60"
      >
        <div className="absolute inset-8 rounded-full border border-orange-200/20" />
        <div className="absolute inset-16 rounded-full border border-orange-200/20" />
      </div>

      <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
          className="mx-auto max-w-3xl text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E9500E] sm:text-sm">
            BUILT FOR ACCOUNTABILITY
          </p>
          <div className="mx-auto mt-2 h-[2px] w-7 rounded-full bg-[#E9500E]" />

          <h2 className="mt-4 text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl lg:text-[48px] lg:leading-[1.12]">
            Records you can trust.
            <span className="block text-[#E9500E]">Know what changed.</span>
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-500 sm:text-lg">
            BrickOps keeps important operational and financial movements connected to their history, plant context and responsible access.
          </p>
        </motion.div>

        {/* 4-Step Timeline Row */}
        <div className="relative mt-14 lg:mt-16">
          
          {/* Continuous Dotted Connector Line with Nodes (Desktop Only) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-8 hidden lg:block z-0"
          >
            <div className="relative border-t-2 border-dashed border-slate-200">
              {/* Central Node 1 */}
              <div className="absolute left-[33.33%] top-1/2 -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-slate-300 border-2 border-[#FAF8F5]" />
              {/* Central Node 2 */}
              <div className="absolute left-[66.66%] top-1/2 -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-slate-300 border-2 border-[#FAF8F5]" />
            </div>
          </div>

          <div className="relative z-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {flow.map((item, index) => {
              const MainIcon = item.icon;
              const style = stepStyles[item.accent];

              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.08 }}
                  className="flex flex-col items-center text-center"
                >
                  {/* Squircle Icon Container */}
                  <div
                    className={`flex h-16 w-16 items-center justify-center rounded-2xl shadow-xs transition-transform duration-200 hover:scale-105 ${style.iconBg}`}
                  >
                    <MainIcon className="h-7 w-7 stroke-[1.8]" />
                  </div>

                  {/* Step Number */}
                  <span
                    className={`mt-4 text-sm font-bold tracking-wider ${style.stepText}`}
                  >
                    {item.step}
                  </span>

                  {/* Step Title */}
                  <h3 className="mt-1.5 text-base font-bold text-[#0F172A] sm:text-lg">
                    {item.title}
                  </h3>

                  {/* Step Text */}
                  <p className="mt-1.5 max-w-[220px] text-xs leading-relaxed text-slate-500 sm:text-sm">
                    {item.text}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Bottom Accountability Card (Matching exact reference card design) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.35 }}
          className="mt-14 sm:mt-16 rounded-[28px] bg-[#EEF2F6] p-6 sm:p-8 shadow-xs border border-slate-200/50"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            
            {/* Left Info Column */}
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-[#E6F7F0] text-[#059669]">
                <ShieldCheck className="h-7 w-7 stroke-[1.8]" />
              </div>
              <div className="pt-0.5">
                <h3 className="text-base font-bold text-[#0F172A] sm:text-lg">
                  Built for accountable operations
                </h3>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
                  Structured records, controlled corrections and responsibility-aware access help keep the operating picture understandable.
                </p>
              </div>
            </div>

            {/* Right Pillars (2x2 Floating White Pill Cards) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto flex-none">
              {pillars.map((pillar) => {
                const PillarIcon = pillar.icon;
                return (
                  <div
                    key={pillar.label}
                    className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 border border-slate-100 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition-shadow duration-200 hover:shadow-md"
                  >
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${pillar.iconBg}`}
                    >
                      <PillarIcon className="h-4.5 w-4.5 stroke-[1.8]" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 sm:text-sm whitespace-nowrap">
                      {pillar.label}
                    </span>
                  </div>
                );
              })}
            </div>

          </div>
        </motion.div>

      </div>
    </section>
  );
}
