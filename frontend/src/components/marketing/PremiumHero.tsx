"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Boxes,
  Factory,
  HardHat,
  Handshake,
  IndianRupee,
  Package,
  PieChart,
  Play,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Users,
  Wallet
} from "lucide-react";
import { motion } from "framer-motion";

const TRUST_POINTS = [
  {
    title: "Plant data stays secure and isolated",
    icon: ShieldCheck,
    iconBg: "bg-orange-50 text-[#E9500E] border-orange-200/80",
  },
  {
    title: "No card required to start",
    icon: CheckCircle2,
    iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200/80",
  },
  {
    title: "Upgrade or cancel anytime",
    icon: ArrowUp,
    iconBg: "bg-blue-50 text-blue-600 border-blue-200/80",
  },
] as const;

// 13 Workflow Steps - MATHEMATICALLY PERFECT CIRCULAR ORBIT
const RAW_STEPS = [
  { step: 1, title: "Plant Setup", icon: Factory },
  { step: 2, title: "Purchase", icon: ShoppingCart },
  { step: 3, title: "Raw Material", icon: Truck },
  { step: 4, title: "Production", icon: Factory },
  { step: 5, title: "Inventory / Stock", icon: Boxes },
  { step: 6, title: "Sales", icon: Handshake },
  { step: 7, title: "Invoice / Billing", icon: Receipt },
  { step: 8, title: "Customer Due / Payment", icon: Users },
  { step: 9, title: "Labour Management", icon: HardHat },
  { step: 10, title: "Expenses / Cashier", icon: Wallet },
  { step: 11, title: "Income", icon: IndianRupee },
  { step: 12, title: "Profit / Loss", icon: PieChart },
  { step: 13, title: "Reports / Dashboard", icon: BarChart3 },
] as const;

// Percentage Radius for Responsive Scaling
const RADIUS_X = 41.5; // % of container width
const RADIUS_Y = 41.5; // % of container height

const WORKFLOW_13_STEPS = RAW_STEPS.map((item, idx) => {
  const angleDeg = -90 + idx * (360 / 13);
  const angleRad = (angleDeg * Math.PI) / 180;
  const x = 50 + RADIUS_X * Math.cos(angleRad);
  const y = 50 + RADIUS_Y * Math.sin(angleRad);
  return {
    ...item,
    xPercent: x,
    yPercent: y,
  };
});

export function PremiumHero() {
  return (
    <section className="relative isolate overflow-hidden overflow-x-clip border-b border-slate-200/80 bg-gradient-to-b from-[#FAF9F6] via-[#F6F5F0] to-[#F1F0E9]">
      {/* Subtle Background Radial Pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#0F1B33_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.03]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-10 h-[460px] w-[460px] rounded-full bg-gradient-to-br from-orange-200/25 via-amber-100/15 to-transparent blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 left-10 h-[380px] w-[380px] rounded-full bg-gradient-to-tr from-blue-100/25 via-slate-100/15 to-transparent blur-3xl"
      />

      <div className="relative mx-auto w-full max-w-[1340px] px-4 pt-2 pb-5 sm:px-6 sm:pt-3.5 sm:pb-7 lg:px-8 lg:pt-4 lg:pb-8 xl:pt-5 xl:pb-10">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-6 xl:gap-8">
          
          {/* LEFT CONTENT COLUMN */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 xl:col-span-6"
          >
            {/* Eyebrow Pill */}
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-orange-200/80 bg-orange-50/90 px-3 py-1 sm:px-3.5 shadow-2xs backdrop-blur-xs">
              <Factory className="h-3.5 w-3.5 text-[#E9500E] flex-none" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.08em] sm:tracking-[0.14em] text-[#D9470A] sm:text-xs leading-tight text-wrap">
                Built specifically for Bricks manufacturing plants
              </span>
            </div>

            {/* Main Headline */}
            <div className="mt-2.5 sm:mt-3">
              <h1 className="text-[25px] xs:text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[#0F1B33] sm:text-[38px] md:text-[44px] lg:text-[46px] xl:text-[52px]">
                Run your Bricks plant <br className="hidden sm:inline" />
                from <span className="text-[#E9500E]">one simple</span> <br className="hidden sm:inline" />
                <span className="text-[#E9500E]">platform.</span>
              </h1>
              {/* Headline Orange Accent Bar */}
              <div className="mt-2 h-1.5 w-14 rounded-full bg-[#E9500E]" />
            </div>

            {/* Supporting Description */}
            <p className="mt-2.5 sm:mt-3 max-w-[540px] text-[14.5px] leading-[1.55] text-slate-600 sm:text-[16px] lg:text-[16.5px]">
              Manage production, raw materials, finished stock, sales, customer/vendor dues, labour, expenses and reports — all in one connected system built for Bricks manufacturing plants.
            </p>

            {/* Action Buttons (CTAs) */}
            <div className="mt-4 sm:mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:flex-nowrap sm:gap-3.5">
              {/* Primary CTA */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto flex-none">
                <Link
                  href="/pricing"
                  className="group flex h-[48px] sm:h-[50px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] px-6 sm:px-7 text-sm font-bold text-white shadow-[0_6px_18px_rgba(233,80,14,0.24)] transition-all duration-200 hover:shadow-[0_10px_24px_rgba(233,80,14,0.34)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 whitespace-nowrap sm:w-auto"
                >
                  <span className="whitespace-nowrap">View Plans &amp; Trials</span>
                  <ArrowRight className="ml-2 h-4 w-4 flex-none transition-transform group-hover:translate-x-1" />
                </Link>
              </motion.div>

              {/* Secondary CTA */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto flex-none">
                <a
                  href="https://youtu.be/bc1BbvlWmNY"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex h-[48px] sm:h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#0F1B33] px-6 sm:px-7 text-sm font-bold text-white shadow-[0_5px_15px_rgba(15,27,51,0.15)] transition-all duration-200 hover:bg-[#1A2C50] hover:shadow-[0_8px_20px_rgba(15,27,51,0.22)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 whitespace-nowrap sm:w-auto"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow-xs transition-transform group-hover:scale-105 flex-none">
                    <Play className="h-3.5 w-3.5 fill-current text-white translate-x-[0.5px]" />
                  </span>
                  <span className="whitespace-nowrap">Watch Demo</span>
                </a>
              </motion.div>

              {/* Tertiary CTA */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto flex-none">
                <Link
                  href="/book-demo"
                  className="flex h-[48px] sm:h-[50px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 sm:px-7 text-sm font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 whitespace-nowrap sm:w-auto"
                >
                  <span className="whitespace-nowrap">Book Free Demo</span>
                </Link>
              </motion.div>
            </div>

            {/* Bottom Hero Trust Points Bar */}
            <div className="mt-5 pt-3 border-t border-slate-200/80">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                {TRUST_POINTS.map((item, idx) => (
                  <div key={item.title} className="flex items-center gap-2">
                    <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-full border ${item.iconBg}`}>
                      <item.icon className="h-3 w-3" />
                    </span>
                    <span className="text-xs sm:text-[13px] font-medium text-slate-700 whitespace-nowrap">
                      {item.title}
                    </span>
                    {idx < TRUST_POINTS.length - 1 && (
                      <span className="hidden sm:block h-3 w-[1px] bg-slate-300/80 sm:ml-2" aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* RIGHT PRODUCT VISUAL COLUMN (Zero Overlap Orbit) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="relative lg:col-span-6 xl:col-span-6 flex flex-col items-center justify-center min-h-0 lg:min-h-[530px]"
          >
            {/* Phone and Desktop Orbit Container */}
            <div className="relative w-full max-w-[340px] sm:max-w-[420px] lg:max-w-[500px] xl:max-w-[530px] lg:aspect-square flex items-center justify-center flex-none lg:scale-[0.92] xl:scale-100 transition-transform">
              
              {/* Mathematically Exact SVG Circle */}
              <svg
                className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                {/* Dashed Base Circle */}
                <circle cx="50" cy="50" r="41.5" stroke="#CBD5E1" strokeWidth="0.35" strokeDasharray="1.2 1.2" opacity="0.75" />
                {/* Subtle Orange Directional Arc */}
                <circle cx="50" cy="50" r="41.5" stroke="#E9500E" strokeWidth="0.35" strokeDasharray="2 4" strokeDashoffset="3" opacity="0.45" />
              </svg>

              {/* CENTRAL PHONE MOCKUP (Dead Center) */}
              <div className="relative lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 z-20 w-[205px] sm:w-[215px] xl:w-[220px] flex-none">
                {/* Phone Outer Shell */}
                <div className="relative rounded-[36px] border-[7px] border-[#0F1B33] bg-[#0F1B33] p-1 shadow-[0_20px_44px_-10px_rgba(15,27,51,0.4)] ring-1 ring-slate-900/10">
                  {/* Dynamic Island / Notch */}
                  <div className="absolute left-1/2 top-2 z-30 h-3 w-20 -translate-x-1/2 rounded-full bg-[#0F1B33]">
                    <div className="absolute right-2 top-0.5 h-1.5 w-1.5 rounded-full bg-slate-800" />
                  </div>

                  {/* Phone Screen Container */}
                  <div className="relative overflow-hidden rounded-[28px] bg-slate-50 text-slate-900 pb-2 pt-4 font-sans">
                    
                    {/* Status Bar */}
                    <div className="flex items-center justify-between px-3.5 py-0.5 text-[8.5px] font-bold text-slate-700">
                      <span>9:41</span>
                      <div className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span className="text-[7.5px] font-bold text-slate-500">5G</span>
                      </div>
                    </div>

                    {/* App Bar Header */}
                    <div className="mt-1 flex items-center justify-between border-b border-slate-200/80 bg-white px-3 py-1.5 shadow-2xs">
                      <div className="flex items-center gap-1.5">
                        <div className="flex h-5.5 w-5.5 items-center justify-center rounded-lg bg-[#E9500E] text-white font-extrabold text-[10px]">
                          B
                        </div>
                        <div>
                          <p className="text-[10px] font-black tracking-tight text-[#0F1B33]">BRICKOPS</p>
                          <p className="text-[7.5px] font-semibold text-emerald-600">● Live Plant Connected</p>
                        </div>
                      </div>
                      <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[7.5px] font-bold text-[#E9500E] border border-orange-200">
                        Fly Ash Plant
                      </span>
                    </div>

                    {/* App Dashboard Visual Cards Grid */}
                    <div className="p-2">
                      <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                          <div>
                            <p className="text-[8.5px] font-bold uppercase text-slate-400">Today&apos;s Production</p>
                            <p className="text-[11px] font-black text-[#0F1B33]">48,500 Bricks</p>
                          </div>
                          <span className="rounded-md bg-emerald-50 px-1 py-0.5 text-[8px] font-bold text-emerald-700">
                            +12.4%
                          </span>
                        </div>
                        <div className="mt-1 grid grid-cols-2 gap-1 text-[8.5px]">
                          <div className="rounded-lg bg-slate-50 p-1">
                            <span className="text-slate-500">Raw Material</span>
                            <p className="font-bold text-slate-800">124 Tons Stock</p>
                          </div>
                          <div className="rounded-lg bg-orange-50/70 p-1">
                            <span className="text-orange-700">Collections</span>
                            <p className="font-bold text-[#D9470A]">₹1,85,400</p>
                          </div>
                        </div>
                      </div>

                      {/* Phone App Grid Modules */}
                      <p className="mt-2 px-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-400">
                        Operating Modules
                      </p>
                      <div className="mt-1 grid grid-cols-3 gap-1">
                        {[
                          { name: "Plant Setup", icon: Factory, color: "bg-amber-50 text-amber-700 border-amber-200" },
                          { name: "Raw Material", icon: Package, color: "bg-blue-50 text-blue-700 border-blue-200" },
                          { name: "Production", icon: Factory, color: "bg-orange-50 text-[#E9500E] border-orange-200" },
                          { name: "Live Stock", icon: Boxes, color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                          { name: "Sales & Dispatch", icon: Handshake, color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
                          { name: "Billing & Dues", icon: Receipt, color: "bg-purple-50 text-purple-700 border-purple-200" },
                          { name: "Labour Mgmt", icon: HardHat, color: "bg-teal-50 text-teal-700 border-teal-200" },
                          { name: "Expenses", icon: Wallet, color: "bg-rose-50 text-rose-700 border-rose-200" },
                          { name: "Reports & P&L", icon: BarChart3, color: "bg-[#0F1B33] text-white border-slate-700" },
                        ].map((mod) => (
                          <div
                            key={mod.name}
                            className={`flex flex-col items-center justify-center rounded-md border p-1 text-center shadow-2xs transition-transform ${mod.color}`}
                          >
                            <mod.icon className="h-3 w-3 mb-0.5" />
                            <span className="text-[7.5px] font-bold leading-tight">{mod.name}</span>
                          </div>
                        ))}
                      </div>

                      {/* Bottom Quick Action Banner inside phone */}
                      <div className="mt-2 flex items-center justify-between rounded-md bg-gradient-to-r from-[#0F1B33] to-[#1E293B] p-1.5 text-white">
                        <div className="flex items-center gap-1">
                          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#E9500E] text-[8px] font-bold">✓</span>
                          <span className="text-[8.5px] font-bold">1 Connected System</span>
                        </div>
                        <span className="text-[8px] font-semibold text-slate-300">v2.4 Active</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 13 WORKFLOW NODES — MATHEMATICALLY PERFECT ORBIT (ICON BADGE CENTER ON ORBIT LINE) */}
              <div className="hidden lg:block">
                {WORKFLOW_13_STEPS.map((item, idx) => (
                  <div
                    key={item.step}
                    style={{
                      left: `${item.xPercent}%`,
                      top: `${item.yPercent}%`,
                      transform: "translate(-50%, -50%)",
                    }}
                    className="absolute z-30 flex flex-col items-center pointer-events-auto"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: 0.03 * idx }}
                      className="flex flex-col items-center text-center"
                    >
                      {/* Circular Icon Badge */}
                      <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/90 bg-white shadow-md transition-transform hover:scale-110">
                        {/* Floating Orange Step Number Badge */}
                        <span className="absolute -top-1.5 -right-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-[#E9500E] text-[10px] font-black text-white shadow-2xs border border-white">
                          {item.step}
                        </span>
                        {/* Icon */}
                        <item.icon className="h-5 w-5 text-slate-700" />
                      </div>
                      {/* Step Text Label */}
                      <span className="mt-1 max-w-[95px] text-[9.5px] font-bold leading-tight text-[#0F1B33] text-center bg-white/95 px-1.5 py-0.5 rounded-md shadow-2xs border border-slate-200/90 whitespace-pre-line">
                        {item.title}
                      </span>
                    </motion.div>
                  </div>
                ))}
              </div>

            </div>

            {/* MOBILE & TABLET SAAS PRODUCT MODULE SHOWCASE (PREMIUM GRID) */}
            <div className="mt-6 w-full lg:hidden">
              <div className="flex items-center justify-center gap-2 mb-3">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E9500E]" />
                <p className="text-center text-[11px] font-extrabold uppercase tracking-wider text-[#D9470A]">
                  13 Connected Operating Modules
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-2.5">
                {WORKFLOW_13_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  const isLastModule = idx === 12;
                  return (
                    <div
                      key={item.step}
                      className={`flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white/95 p-2.5 sm:p-3 shadow-2xs backdrop-blur-2xs transition-all hover:border-orange-300 ${
                        isLastModule ? "col-span-2 sm:col-span-1 justify-center sm:justify-start" : ""
                      }`}
                    >
                      <div className="relative flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-lg bg-orange-50/90 text-[#E9500E] border border-orange-200/70">
                        <Icon className="h-3.5 w-3.5" />
                        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#E9500E] text-[8.5px] font-black text-white shadow-xs border border-white">
                          {item.step}
                        </span>
                      </div>
                      <span className="text-[11.5px] font-bold text-[#0F1B33] leading-tight flex-1 break-words">
                        {item.title}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

          </motion.div>

        </div>
      </div>
    </section>
  );
}

