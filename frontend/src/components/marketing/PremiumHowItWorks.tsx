"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowDown,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Settings2,
  ShieldCheck
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Configure your factory",
    description: "Set up your plant structure once.",
    accent: "orange",
    icon: Settings2,
    items: [
      "Plants & brick sizes",
      "Materials",
      "Customers & vendors",
      "Users & roles"
    ]
  },
  {
    number: "02",
    title: "Record daily operations",
    description: "Record your plant's day-to-day operations in one place.",
    accent: "emerald",
    icon: ClipboardList,
    items: [
      "Production & consumption",
      "Purchases & stock movement",
      "Sales & payments",
      "Labour & expenses"
    ]
  },
  {
    number: "03",
    title: "Review and act",
    description: "Review stock, dues and reports from one connected operating view.",
    accent: "blue",
    icon: BarChart3,
    items: [
      "Stock summary",
      "Customer/vendor dues",
      "Reports & dashboards",
      "Operational follow-up"
    ]
  }
] as const;

const tone = {
  orange: {
    badge: "bg-[#E9500E] text-white",
    iconBg: "bg-orange-50 text-[#E9500E] border-orange-100",
    check: "text-[#E9500E]",
    glow: "hover:border-orange-300/80"
  },
  emerald: {
    badge: "bg-emerald-600 text-white",
    iconBg: "bg-emerald-50 text-emerald-600 border-emerald-100",
    check: "text-emerald-600",
    glow: "hover:border-emerald-300/80"
  },
  blue: {
    badge: "bg-[#1E3A8A] text-white",
    iconBg: "bg-blue-50 text-[#1E3A8A] border-blue-100",
    check: "text-blue-600",
    glow: "hover:border-blue-300/80"
  }
} as const;

export function PremiumHowItWorks() {
  return (
    <section id="how-it-works" className="relative bg-[#FAFAF8] py-12 sm:py-16 lg:py-20 border-y border-slate-200/60">
      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
          className="mx-auto max-w-3xl text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E9500E] sm:text-sm">
            HOW IT WORKS
          </p>
          <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-[#0F1B33] sm:text-4xl lg:text-[46px] lg:leading-[1.12]">
            Simple to start. Easy to run.
            <span className="block text-[#E9500E]">Built for the way brick plants work.</span>
          </h2>
          <p className="mx-auto mt-3.5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Set up your plant, record daily operations, and review everything in one connected system.
          </p>
        </motion.header>

        {/* 3-Step Journey Grid */}
        <div className="relative mt-10 lg:mt-12">
          
          {/* Connector Line with Arrows (Desktop 1024px+) */}
          <div aria-hidden className="absolute left-[18%] right-[18%] top-[4.25rem] hidden lg:flex items-center justify-between z-0 pointer-events-none">
            <div className="flex-1 border-t-2 border-dashed border-slate-200" />
            <ArrowRight className="h-4 w-4 text-slate-300 mx-2 flex-none" />
            <div className="flex-1 border-t-2 border-dashed border-slate-200" />
            <ArrowRight className="h-4 w-4 text-slate-300 mx-2 flex-none" />
            <div className="flex-1 border-t-2 border-dashed border-slate-200" />
          </div>

          <div className="relative z-10 grid gap-6 lg:grid-cols-3 lg:gap-8">
            {steps.map((step, index) => {
              const MainIcon = step.icon;
              const stepTone = tone[step.accent];

              return (
                <div key={step.number} className="flex flex-col">
                  
                  {/* Step Card */}
                  <motion.article
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: index * 0.1 }}
                    whileHover={{ y: -3 }}
                    className={`group relative flex flex-1 flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_2px_12px_rgba(15,27,51,0.03)] transition-all duration-200 hover:shadow-[0_8px_24px_rgba(15,27,51,0.08)] ${stepTone.glow}`}
                  >
                    <div>
                      {/* Top Header: Badge + Main Icon */}
                      <div className="flex items-center justify-between">
                        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${stepTone.badge}`}>
                          {step.number}
                        </span>

                        <div className={`flex h-12 w-12 items-center justify-center rounded-xl border ${stepTone.iconBg}`}>
                          <MainIcon className="h-6 w-6 stroke-[1.8]" />
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h3 className="mt-5 text-xl font-bold tracking-tight text-[#0F1B33] lg:text-[22px]">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {step.description}
                      </p>

                      {/* Divider & Capability List */}
                      <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
                        {step.items.map((item) => (
                          <li key={item} className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                            <CheckCircle2 className={`h-4 w-4 flex-none ${stepTone.check}`} />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </motion.article>

                  {/* Vertical Connector Arrow (Mobile & Tablet Stack) */}
                  {index < steps.length - 1 && (
                    <div className="flex justify-center py-2 lg:hidden">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* CTA Area */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.35 }}
          className="mt-10 sm:mt-12 flex flex-col items-center text-center"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 w-full sm:w-auto">
            <Link
              href="/pricing"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-[#E9500E] px-7 text-base font-semibold text-white shadow-[0_4px_16px_rgba(233,80,14,0.28)] transition-all duration-200 hover:bg-[#d44309] hover:shadow-[0_6px_20px_rgba(233,80,14,0.38)] active:scale-[0.98]"
            >
              View Plans &amp; Trials <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
            <Link
              href="/book-demo"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-7 text-base font-semibold text-[#0F1B33] shadow-sm transition-all duration-200 hover:bg-slate-50 hover:border-slate-400 active:scale-[0.98]"
            >
              Book Demo
            </Link>
          </div>

          <div className="mt-3.5 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600 flex-none" />
            <span>No credit card required</span>
          </div>
        </motion.div>

      </div>
    </section>
  );
}
