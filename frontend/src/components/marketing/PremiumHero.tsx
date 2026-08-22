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
    iconBg: "bg-orange-50 text-[#E9500E] border-orange-200/90",
  },
  {
    title: "No card required to start",
    icon: CheckCircle2,
    iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200/90",
  },
  {
    title: "Upgrade or cancel anytime",
    icon: ArrowUp,
    iconBg: "bg-blue-50 text-blue-600 border-blue-200/90",
  },
] as const;

// 13 WORKFLOW STEPS - MATHEMATICALLY PRECISE CIRCULAR ORBIT
const RAW_STEPS = [
  { step: 1, title: "Plant Setup", icon: Factory, labelLines: ["Plant Setup"] },
  { step: 2, title: "Purchase", icon: ShoppingCart, labelLines: ["Purchase"] },
  { step: 3, title: "Raw Material", icon: Truck, labelLines: ["Raw Material"] },
  { step: 4, title: "Production", icon: Factory, labelLines: ["Production"] },
  { step: 5, title: "Inventory / Stock", icon: Boxes, labelLines: ["Inventory /", "Stock"] },
  { step: 6, title: "Sales", icon: Handshake, labelLines: ["Sales"] },
  { step: 7, title: "Invoice / Billing", icon: Receipt, labelLines: ["Invoice /", "Billing"] },
  { step: 8, title: "Customer Due / Receivables", icon: Users, labelLines: ["Customer Due /", "Receivables"] },
  { step: 9, title: "Labour Management", icon: HardHat, labelLines: ["Labour", "Management"] },
  { step: 10, title: "Expenses / Cashier", icon: Wallet, labelLines: ["Expenses /", "Cashier"] },
  { step: 11, title: "Income", icon: IndianRupee, labelLines: ["Income"] },
  { step: 12, title: "Profit / Loss", icon: PieChart, labelLines: ["Profit / Loss"] },
  { step: 13, title: "Reports / Dashboard", icon: BarChart3, labelLines: ["Reports /", "Dashboard"] },
] as const;

// Mathematically Exact Circular Radius Percentage of container
const RADIUS_PERCENT = 43.8; // Radius % from center (50, 50)

const WORKFLOW_13_STEPS = RAW_STEPS.map((item, idx) => {
  // -90deg places Step 1 at top-center (12 o'clock)
  const angleDeg = -90 + idx * (360 / 13);
  const angleRad = (angleDeg * Math.PI) / 180;
  const x = 50 + RADIUS_PERCENT * Math.cos(angleRad);
  const y = 50 + RADIUS_PERCENT * Math.sin(angleRad);
  return {
    ...item,
    angleDeg,
    xPercent: Number(x.toFixed(3)),
    yPercent: Number(y.toFixed(3)),
  };
});

export function PremiumHero() {
  return (
    <section className="relative isolate overflow-hidden overflow-x-clip bg-[#FAF9F7] text-[#0F1B33]">
      {/* 1. FACTORY BACKGROUND IMAGE & RESPONSIVE MASKS */}
      <div className="pointer-events-none absolute inset-0 select-none overflow-hidden" aria-hidden="true">
        {/* Real Brick Manufacturing Factory Background */}
        <div className="absolute inset-0 h-full w-full lg:left-auto lg:right-0 lg:w-[55%] xl:w-[57%]">
          <img
            src="/marketing/about-factory-hero.webp"
            alt="BrickOps brick manufacturing factory plant"
            className="h-full w-full object-cover object-[72%_center] xl:object-[78%_center] opacity-20 sm:opacity-25 lg:opacity-90 xl:opacity-100 transition-opacity duration-300"
          />
          {/* Desktop Left-to-Right Warm-White Gradient Fade for Pristine Text Readability */}
          <div className="absolute inset-y-0 left-0 hidden lg:block w-44 xl:w-60 bg-gradient-to-r from-[#FAF9F7] via-[#FAF9F7]/80 to-transparent" />
          {/* Subtle Local Contrast Softening for Orbit Readability */}
          <div className="absolute inset-0 hidden lg:block bg-gradient-to-t from-[#FAF9F7]/40 via-transparent to-[#FAF9F7]/30" />
        </div>

        {/* Global Warm Left Overlay: Guarantees 100% Contrast for Headline & Copy */}
        <div className="absolute inset-y-0 left-0 w-full lg:w-[50%] bg-gradient-to-r from-[#FAF9F7] via-[#FAF9F7]/95 to-transparent" />

        {/* Subtle Industrial Grid Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#0F1B33_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.03]" />
        
        {/* Soft Warm Ambient Radial Glows */}
        <div className="absolute -top-32 left-1/4 h-[420px] w-[420px] rounded-full bg-orange-100/25 blur-3xl" />
        <div className="absolute top-1/3 right-10 h-[500px] w-[500px] rounded-full bg-amber-50/30 blur-3xl" />
      </div>

      {/* 2. MAIN HERO CONTAINER */}
      <div className="relative mx-auto w-full max-w-[1360px] px-4 pt-3 pb-6 sm:px-6 sm:pt-4 sm:pb-8 lg:px-8 lg:pt-6 lg:pb-10 xl:pt-7 xl:pb-12">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-4 xl:gap-6">
          
          {/* LEFT CONTENT COLUMN (~45% width on desktop) */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 xl:col-span-6 z-10 flex flex-col justify-center"
          >
            {/* Eyebrow Pill */}
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-orange-200/90 bg-orange-50/90 px-3 sm:px-3.5 py-1 shadow-2xs backdrop-blur-xs w-fit">
              <Factory className="h-3.5 w-3.5 text-[#E9500E] flex-none" />
              <span className="text-[10.5px] sm:text-xs font-extrabold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#D9470A] leading-tight">
                BUILT SPECIFICALLY FOR BRICKS MANUFACTURING PLANTS
              </span>
            </div>

            {/* Main Headline */}
            <div className="mt-3 sm:mt-3.5">
              <h1 className="text-[32px] xs:text-[36px] sm:text-[42px] lg:text-[44px] xl:text-[52px] font-extrabold leading-[1.1] tracking-[-0.035em] text-[#0F1B33]">
                Run your Bricks plant <br className="hidden sm:inline" />
                from <span className="text-[#E9500E]">one simple</span> <br className="hidden sm:inline" />
                <span className="text-[#E9500E]">platform.</span>
              </h1>
            </div>

            {/* Supporting Description */}
            <p className="mt-3 sm:mt-3.5 max-w-[550px] text-[15px] sm:text-[16px] lg:text-[16.5px] leading-[1.6] text-slate-600 font-normal">
              Manage production, raw materials, finished stock, sales, customer/vendor dues, labour, expenses and reports — all in one connected system built for Bricks manufacturing plants.
            </p>

            {/* Action Buttons (3-Tier CTA Hierarchy - Inline on Desktop) */}
            <div className="mt-5 sm:mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center lg:gap-2.5 xl:gap-3">
              {/* Primary CTA: View Plans & Trials */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto flex-none">
                <Link
                  href="/pricing"
                  className="group flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center rounded-xl bg-[#E9500E] hover:bg-[#D9470A] px-4.5 sm:px-5 xl:px-6 text-[13.5px] sm:text-[14px] font-bold text-white shadow-[0_6px_20px_rgba(233,80,14,0.28)] transition-all duration-200 hover:shadow-[0_8px_24px_rgba(233,80,14,0.36)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 whitespace-nowrap"
                >
                  <span>View Plans &amp; Trials</span>
                  <ArrowRight className="ml-2 h-4 w-4 flex-none transition-transform group-hover:translate-x-1" />
                </Link>
              </motion.div>

              {/* Secondary CTA: Watch Demo */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto flex-none">
                <a
                  href="https://youtu.be/bc1BbvlWmNY"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0F1B33] hover:bg-[#182B4F] px-4.5 sm:px-5 xl:px-5.5 text-[13.5px] sm:text-[14px] font-bold text-white shadow-[0_4px_16px_rgba(15,27,51,0.14)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 whitespace-nowrap"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white shadow-xs transition-transform group-hover:scale-105 flex-none">
                    <Play className="h-2.5 w-2.5 fill-current text-white translate-x-[0.5px]" />
                  </span>
                  <span>Watch Demo</span>
                </a>
              </motion.div>

              {/* Tertiary CTA: Book Free Demo */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="w-full sm:w-auto flex-none">
                <Link
                  href="/book-demo"
                  className="flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4.5 sm:px-5 xl:px-5.5 text-[13.5px] sm:text-[14px] font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 whitespace-nowrap"
                >
                  <span>Book Free Demo</span>
                </Link>
              </motion.div>
            </div>

            {/* Bottom Hero Trust Points Bar (Sleek, Compact, 1 Clean Row) */}
            <div className="mt-5 sm:mt-6 pt-3.5 border-t border-slate-200/80">
              <div className="flex flex-wrap items-center gap-x-3.5 sm:gap-x-4 lg:gap-x-3.5 xl:gap-x-4 gap-y-2">
                {TRUST_POINTS.map((item, idx) => (
                  <div key={item.title} className="flex items-center gap-1.5 sm:gap-2">
                    <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-full border ${item.iconBg}`}>
                      <item.icon className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                    </span>
                    <span className="text-[11.5px] sm:text-[12.5px] font-medium text-slate-700 whitespace-nowrap">
                      {item.title}
                    </span>
                    {idx < TRUST_POINTS.length - 1 && (
                      <span className="hidden lg:inline-block h-3 w-[1px] bg-slate-300/80 ml-1.5" aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* RIGHT PRODUCT VISUAL COLUMN (~55% width on desktop) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="relative lg:col-span-6 xl:col-span-6 flex flex-col items-center justify-center min-h-0"
          >
            {/* Desktop & Tablet Orbit Container */}
            <div className="relative w-full max-w-[340px] sm:max-w-[420px] md:max-w-[480px] lg:max-w-[510px] xl:max-w-[570px] aspect-square flex items-center justify-center flex-none">
              
              {/* Localized Ambient Glow behind phone & orbit */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 hidden md:block h-[440px] w-[440px] xl:h-[490px] xl:w-[490px] rounded-full bg-white/80 backdrop-blur-xs shadow-[0_0_90px_rgba(255,255,255,0.95)]"
              />

              {/* Mathematically Exact SVG Orbit Circle */}
              <svg
                className="pointer-events-none absolute inset-0 hidden md:block h-full w-full"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                {/* Dashed Base Orbit Circle */}
                <circle
                  cx="50"
                  cy="50"
                  r={RADIUS_PERCENT}
                  stroke="#CBD5E1"
                  strokeWidth="0.4"
                  strokeDasharray="1.2 1.2"
                  opacity="0.8"
                />
                {/* Low-Opacity BrickOps Orange Directional Accent Orbit */}
                <circle
                  cx="50"
                  cy="50"
                  r={RADIUS_PERCENT}
                  stroke="#E9500E"
                  strokeWidth="0.45"
                  strokeDasharray="2.5 4.5"
                  strokeDashoffset="3"
                  opacity="0.5"
                />
              </svg>

              {/* CENTRAL PHONE MOCKUP (Primary Right-Side Focal Point) */}
              <div className="relative md:absolute md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 z-20 w-[190px] sm:w-[200px] md:w-[195px] lg:w-[195px] xl:w-[212px] flex-none">
                {/* Phone Outer Chassis */}
                <div className="relative rounded-[34px] xl:rounded-[36px] border-[6px] xl:border-[6.5px] border-[#0F1B33] bg-[#0F1B33] p-1 shadow-[0_24px_50px_-12px_rgba(15,27,51,0.38)] ring-1 ring-slate-900/10">
                  {/* Dynamic Island / Notch */}
                  <div className="absolute left-1/2 top-2 z-30 h-2.5 xl:h-3 w-16 xl:w-20 -translate-x-1/2 rounded-full bg-[#0F1B33]">
                    <div className="absolute right-2 top-0.5 h-1.5 w-1.5 rounded-full bg-slate-800" />
                  </div>

                  {/* Phone Screen Container */}
                  <div className="relative overflow-hidden rounded-[26px] xl:rounded-[28px] bg-slate-50 text-slate-900 pb-2.5 pt-3.5 font-sans">
                    
                    {/* Status Bar */}
                    <div className="flex items-center justify-between px-3.5 py-0.5 text-[8px] font-bold text-slate-700">
                      <span>9:41</span>
                      <div className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span className="text-[7px] font-bold text-slate-500">5G</span>
                      </div>
                    </div>

                    {/* App Header Bar */}
                    <div className="mt-1 flex items-center justify-between border-b border-slate-200/80 bg-white px-2.5 xl:px-3 py-1.5 shadow-2xs">
                      <div className="flex items-center gap-1.5">
                        <div className="flex h-5 w-5 items-center justify-center rounded-lg bg-[#E9500E] text-white font-extrabold text-[9.5px]">
                          B
                        </div>
                        <div>
                          <p className="text-[9px] font-black tracking-tight text-[#0F1B33]">BRICKOPS</p>
                          <p className="text-[7px] font-semibold text-emerald-600">● Live Plant Connected</p>
                        </div>
                      </div>
                      <span className="rounded-full bg-orange-50 px-1.5 py-0.5 text-[7px] font-bold text-[#E9500E] border border-orange-200">
                        Pro Plan
                      </span>
                    </div>

                    {/* App Live Production Visual Card */}
                    <div className="p-1.5 xl:p-2">
                      <div className="rounded-xl border border-slate-200 bg-white p-1.5 xl:p-2 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                          <div>
                            <p className="text-[7.5px] font-bold uppercase text-slate-400">Today&apos;s Production</p>
                            <p className="text-[11px] xl:text-[11.5px] font-black text-[#0F1B33]">48,500 Bricks</p>
                          </div>
                          <span className="rounded-md bg-emerald-50 px-1 py-0.5 text-[7px] xl:text-[7.5px] font-bold text-emerald-700">
                            +12.4%
                          </span>
                        </div>
                        <div className="mt-1 grid grid-cols-2 gap-1 text-[7.5px] xl:text-[8px]">
                          <div className="rounded-lg bg-slate-50 p-1">
                            <span className="text-slate-500">Raw Material</span>
                            <p className="font-bold text-slate-800">124 Ton Stock</p>
                          </div>
                          <div className="rounded-lg bg-orange-50/70 p-1">
                            <span className="text-orange-700">Collections</span>
                            <p className="font-bold text-[#D9470A]">₹1,85,400</p>
                          </div>
                        </div>
                      </div>

                      {/* Phone App Operating Modules Grid */}
                      <p className="mt-1.5 px-0.5 text-[7px] font-bold uppercase tracking-wider text-slate-400">
                        Operating Modules
                      </p>
                      <div className="mt-1 grid grid-cols-3 gap-1">
                        {[
                          { name: "Plant Setup", icon: Factory, color: "bg-amber-50 text-amber-700 border-amber-200" },
                          { name: "Raw Material", icon: Package, color: "bg-blue-50 text-blue-700 border-blue-200" },
                          { name: "Production", icon: Factory, color: "bg-orange-50 text-[#E9500E] border-orange-200" },
                          { name: "Inventory", icon: Boxes, color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                          { name: "Sales & Dispatch", icon: Handshake, color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
                          { name: "Billing & Dues", icon: Receipt, color: "bg-purple-50 text-purple-700 border-purple-200" },
                          { name: "Labour Mgmt", icon: HardHat, color: "bg-teal-50 text-teal-700 border-teal-200" },
                          { name: "Expenses", icon: Wallet, color: "bg-rose-50 text-rose-700 border-rose-200" },
                          { name: "Reports & P&L", icon: BarChart3, color: "bg-[#0F1B33] text-white border-slate-700" },
                        ].map((mod) => (
                          <div
                            key={mod.name}
                            className={`flex flex-col items-center justify-center rounded-md border p-0.5 xl:p-1 text-center shadow-2xs transition-transform ${mod.color}`}
                          >
                            <mod.icon className="h-2.5 w-2.5 mb-0.5" />
                            <span className="text-[6.5px] xl:text-[7px] font-bold leading-tight">{mod.name}</span>
                          </div>
                        ))}
                      </div>

                      {/* Bottom Connected System Banner */}
                      <div className="mt-1.5 flex items-center justify-between rounded-md bg-gradient-to-r from-[#0F1B33] to-[#1E293B] p-1.5 text-white">
                        <div className="flex items-center gap-1">
                          <span className="flex h-3 w-3 items-center justify-center rounded-full bg-[#E9500E] text-[7px] font-bold">✓</span>
                          <span className="text-[7.5px] font-bold">1 Connected System</span>
                        </div>
                        <span className="text-[7px] font-semibold text-slate-300">v2.4 Active</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 13 WORKFLOW NODES — MATHEMATICALLY PRECISE CIRCULAR PLACEMENT (TABLET & DESKTOP) */}
              <div className="hidden md:block">
                {WORKFLOW_13_STEPS.map((item, idx) => (
                  <div
                    key={item.step}
                    style={{
                      left: `${item.xPercent}%`,
                      top: `${item.yPercent}%`,
                      transform: "translate(-50%, -50%)",
                    }}
                    className="absolute z-30 flex flex-col items-center pointer-events-auto select-none"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.3, delay: 0.02 * idx }}
                      whileHover={{ scale: 1.05 }}
                      className="flex flex-col items-center text-center group cursor-default"
                    >
                      {/* Circular White Icon Surface */}
                      <div className="relative flex h-9 w-9 lg:h-9.5 lg:w-9.5 xl:h-10.5 xl:w-10.5 items-center justify-center rounded-full border border-slate-200/90 bg-white shadow-[0_3px_10px_rgba(15,27,51,0.08)] transition-all duration-200 group-hover:border-orange-300 group-hover:shadow-[0_4px_14px_rgba(233,80,14,0.18)]">
                        {/* BrickOps Orange Step Badge */}
                        <span className="absolute -top-1.5 -right-1.5 z-10 flex h-4.5 w-4.5 xl:h-5 xl:w-5 items-center justify-center rounded-full bg-[#E9500E] text-[8.5px] lg:text-[9px] xl:text-[9.5px] font-black text-white shadow-2xs border-2 border-white">
                          {item.step}
                        </span>
                        {/* Node Icon */}
                        <item.icon className="h-4 w-4 lg:h-4.5 lg:w-4.5 xl:h-5 xl:w-5 text-slate-700 group-hover:text-[#E9500E] transition-colors" />
                      </div>
                      
                      {/* Crisp Clean Label Badge (Max 2 lines, controlled wrap) */}
                      <div className="mt-1 flex flex-col items-center justify-center rounded-md border border-slate-200/80 bg-white/95 backdrop-blur-2xs px-1.5 py-0.5 shadow-2xs max-w-[74px] lg:max-w-[80px] xl:max-w-[88px]">
                        {item.labelLines.map((line) => (
                          <span
                            key={line}
                            className="block text-[8px] lg:text-[8.5px] xl:text-[9.5px] font-bold leading-[1.15] text-[#0F1B33] whitespace-nowrap text-center"
                          >
                            {line}
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  </div>
                ))}
              </div>

            </div>

            {/* MOBILE ONLY (UNDER 768px): 13-STEP CONNECTED MODULE SHOWCASE */}
            <div className="mt-6 w-full md:hidden">
              <div className="flex items-center justify-center gap-2 mb-3">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E9500E]" />
                <p className="text-center text-[11px] font-extrabold uppercase tracking-wider text-[#D9470A]">
                  13 Connected Operating Modules
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-2.5">
                {WORKFLOW_13_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  const isLastModule = idx === 12;
                  return (
                    <div
                      key={item.step}
                      className={`flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/95 p-2 sm:p-2.5 shadow-2xs backdrop-blur-2xs transition-all hover:border-orange-300 ${
                        isLastModule ? "col-span-2 sm:col-span-1 justify-center sm:justify-start" : ""
                      }`}
                    >
                      <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50/90 text-[#E9500E] border border-orange-200/70">
                        <Icon className="h-3.5 w-3.5" />
                        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#E9500E] text-[8px] font-black text-white shadow-xs border border-white">
                          {item.step}
                        </span>
                      </div>
                      <span className="text-[11px] font-bold text-[#0F1B33] leading-tight flex-1 break-words">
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

