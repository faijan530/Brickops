"use client";

import Link from "next/link";
import {
  ArrowDown,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Database,
  Factory,
  Gift,
  IndianRupee,
  Lock,
  Play,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { motion } from "framer-motion";

const WATCH_DEMO_URL = "https://youtu.be/bc1BbvlWmNY";

const COMPACT_TRUST_POINTS = [
  {
    title: "₹0 Free plan",
    subtitle: "Start instantly",
    icon: Gift,
  },
  {
    title: "No card required",
    subtitle: "100% risk free",
    icon: CreditCard,
  },
  {
    title: "Upgrade anytime",
    subtitle: "Only pay when needed",
    icon: TrendingUp,
  },
] as const;

const MANUFACTURING_VALUE_POINTS = [
  {
    title: "Complete Plant Operations",
    description: "Manage production, raw materials, inventory, sales, dues and more.",
    icon: Factory,
  },
  {
    title: "Real-time Insights",
    description: "Reports and dashboards to make faster, smarter business decisions.",
    icon: BarChart3,
  },
  {
    title: "Secure & Reliable",
    description: "Enterprise-grade security with role-based access & tenant isolation.",
    icon: ShieldCheck,
  },
  {
    title: "Scalable Pricing",
    description: "Choose the plan that fits today and scale as your plant grows.",
    icon: IndianRupee,
  },
] as const;

const BOTTOM_TRUST_ITEMS = [
  {
    title: "Role-based access",
    subtitle: "Secure and controlled access for your team.",
    icon: ShieldCheck,
  },
  {
    title: "Tenant-isolated records",
    subtitle: "Your data, always separate and protected.",
    icon: Database,
  },
  {
    title: "No per-transaction charge",
    subtitle: "Transparent pricing with no hidden costs.",
    icon: IndianRupee,
  },
  {
    title: "Core data integrity",
    subtitle: "Accurate, consistent and reliable data you can trust.",
    icon: Lock,
  },
] as const;

export function PricingHero() {
  const scrollToPlans = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById("plans");
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="relative isolate overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-[#FAF9F6] via-[#F7F6F1] to-[#F1F0E9] py-4 sm:py-5 lg:py-6">
      {/* Background Radial Pattern & Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#0F1B33_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.025]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -right-20 h-[360px] w-[360px] rounded-full bg-gradient-to-br from-orange-200/20 via-amber-100/10 to-transparent blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-[1280px] px-3.5 sm:px-6 lg:px-8">
        {/* Main 2-Column Grid */}
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center xl:gap-10">
          
          {/* LEFT COLUMN: Pricing Positioning */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 xl:col-span-6"
          >
            {/* PRICING Eyebrow Badge */}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200/90 bg-orange-50/90 px-3 py-0.5 shadow-2xs backdrop-blur-xs">
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#E9500E] text-[9px] font-black text-white">
                ₹
              </span>
              <span className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#D9470A]">
                PRICING
              </span>
            </div>

            {/* Main Headline */}
            <div className="mt-2.5">
              <h1 className="text-[26px] font-black leading-[1.08] tracking-[-0.035em] text-[#0F1B33] sm:text-[36px] md:text-[40px] lg:text-[44px] xl:text-[46px]">
                Start free. <br />
                Pay for more capacity <br />
                only <span className="text-[#E9500E]">when you need it.</span>
              </h1>
            </div>

            {/* Supporting Copy */}
            <p className="mt-2.5 max-w-[540px] text-[13.5px] leading-[1.55] text-slate-600 sm:text-[15px]">
              BrickOps helps bricks manufacturing plants run every operation in one connected platform — from production to payments.
            </p>

            {/* Compact Trust Points (Clean Grid on Mobile, Column Dividers on Desktop) */}
            <div className="mt-3.5 rounded-2xl border border-slate-200/80 bg-white/80 p-3 sm:p-3.5 shadow-2xs backdrop-blur-xs">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-slate-200/80">
                {COMPACT_TRUST_POINTS.map((pt, idx) => (
                  <div
                    key={pt.title}
                    className={`flex items-center gap-2.5 ${idx > 0 ? "sm:pl-3.5" : ""}`}
                  >
                    <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200/70">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <div className="flex flex-wrap items-baseline gap-x-1.5 sm:flex-col sm:gap-0">
                      <span className="text-[12.5px] sm:text-[13px] font-extrabold text-[#0F1B33] leading-tight whitespace-nowrap">
                        {pt.title}
                      </span>
                      <span className="text-[11px] sm:text-[11.5px] font-medium text-slate-500 leading-tight whitespace-nowrap">
                        {pt.subtitle}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CTAs */}
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              {/* Primary CTA */}
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                <Link
                  href="#plans"
                  onClick={scrollToPlans}
                  className="group flex h-[48px] sm:h-[46px] w-full items-center justify-center rounded-xl bg-[#E9500E] px-6 text-sm font-bold text-white shadow-[0_4px_14px_rgba(233,80,14,0.2)] transition-all duration-200 hover:bg-orange-700 hover:shadow-[0_8px_20px_rgba(233,80,14,0.28)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 sm:w-auto"
                >
                  <span>Explore Plans</span>
                  <ArrowDown className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-y-0.5" />
                </Link>
              </motion.div>

              {/* Secondary CTA */}
              <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto">
                <a
                  href={WATCH_DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex h-[48px] sm:h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-sm font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 sm:w-auto"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0F1B33] text-white shadow-2xs transition-transform group-hover:scale-105 flex-none">
                    <Play className="h-2.5 w-2.5 fill-current text-white translate-x-[0.5px]" />
                  </span>
                  <span>Watch Demo</span>
                </a>
              </motion.div>
            </div>

            {/* Bottom Supporting Trust Sentence */}
            <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] sm:text-[12px] font-medium text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-[#E9500E] flex-none" />
              <span>Trusted by growing brick plants to simplify operations and drive profits.</span>
            </div>
          </motion.div>

          {/* RIGHT COLUMN: Compact 2x2 Feature Grid */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="relative lg:col-span-6 xl:col-span-6"
          >
            {/* Far Right Background Mesh Texture */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-3 -top-4 h-full w-[220px] rounded-3xl bg-[radial-gradient(#E9500E_1.5px,transparent_1.5px)] [background-size:16px_16px] opacity-15"
            />

            <div className="relative rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 sm:p-5 shadow-2xs backdrop-blur-xs">
              {/* Heading */}
              <div>
                <p className="text-[11px] sm:text-[11.5px] font-extrabold text-[#0F1B33]">
                  Built specifically for
                </p>
                <h2 className="mt-0.5 text-[18px] sm:text-[22px] font-extrabold text-[#0F1B33]">
                  <span className="text-[#E9500E]">Bricks Manufacturing Plants</span>
                </h2>
                <div className="mt-1.5 mb-3 h-1 w-10 rounded-full bg-[#E9500E]" />
              </div>

              {/* 2x2 Feature Grid (Single col or 2-col responsive) */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                {MANUFACTURING_VALUE_POINTS.map((item, idx) => (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: 0.08 + idx * 0.04 }}
                    className="flex items-start gap-2.5 sm:flex-col sm:items-start rounded-xl border border-slate-200/70 bg-white p-2.5 sm:p-3 shadow-2xs transition-all hover:border-orange-200"
                  >
                    <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-orange-100/80 text-[#E9500E] border border-orange-200/60 shadow-2xs flex-none">
                      <item.icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                    </div>
                    <div>
                      <h3 className="text-[13.5px] sm:text-[14px] font-bold text-[#0F1B33] leading-snug">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-[11.5px] sm:text-[12px] leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>

        </div>

        {/* BOTTOM SLIM TRUST STRIP */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
          className="mt-4 sm:mt-5 rounded-2xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-2xs lg:mt-6"
        >
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-slate-200/80">
            {BOTTOM_TRUST_ITEMS.map((item, idx) => (
              <div
                key={item.title}
                className={`flex items-start gap-2 sm:gap-2.5 ${idx > 0 ? "lg:pl-4" : ""}`}
              >
                <div className="mt-0.5 flex h-7 w-7 sm:h-8 sm:w-8 flex-none items-center justify-center rounded-xl bg-orange-50 text-[#E9500E] border border-orange-200/80 shadow-2xs">
                  <item.icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-emerald-600">✓</span>
                    <h4 className="text-[12px] sm:text-[12.5px] font-bold text-[#0F1B33] leading-tight">
                      {item.title}
                    </h4>
                  </div>
                  <p className="mt-0.5 text-[10.5px] sm:text-[11px] font-medium leading-tight text-slate-500">
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

      </div>
    </section>
  );
}
