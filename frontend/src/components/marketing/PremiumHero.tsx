"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUp,
  BarChart3,
  Bell,
  Boxes,
  Calendar,
  CheckCircle2,
  Factory,
  FileText,
  IndianRupee,
  Package,
  PieChart,
  Play,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  User,
  Users,
  Wallet
} from "lucide-react";
import { motion } from "framer-motion";

const TRUST_POINTS = [
  {
    title: "Your plant data is safe and private",
    icon: ShieldCheck,
    iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200/90",
  },
  {
    title: "No card needed to get started",
    icon: CheckCircle2,
    iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200/90",
  },
  {
    title: "Upgrade or cancel anytime",
    icon: RefreshCw,
    iconBg: "bg-emerald-50 text-emerald-600 border-emerald-200/90",
  },
] as const;

// 13 WORKFLOW STEPS - MATHEMATICALLY PRECISE ELLIPTICAL / CIRCULAR ORBIT
const RAW_STEPS = [
  { step: 1, title: "Plant Setup", icon: Factory, labelLines: ["Plant Setup"] },
  { step: 2, title: "Purchases", icon: ShoppingCart, labelLines: ["Purchases"] },
  { step: 3, title: "Materials", icon: Package, labelLines: ["Materials"] },
  { step: 4, title: "Production", icon: Settings, labelLines: ["Production"] },
  { step: 5, title: "Brick Stock", icon: Boxes, labelLines: ["Brick Stock"] },
  { step: 6, title: "Labor", icon: IndianRupee, labelLines: ["Labor"] },
  { step: 6, title: "Sales", icon: IndianRupee, labelLines: ["Sales"] },
  { step: 7, title: "Payments", icon: Wallet, labelLines: ["Payments"] },
  { step: 8, title: "Parties", icon: Users, labelLines: ["Parties"] },
  { step: 9, title: "Labour", icon: User, labelLines: ["Labour"] },
  { step: 10, title: "Labour", icon: FileText, labelLines: ["Labour"] },
  { step: 11, title: "Income", icon: ArrowUp, labelLines: ["Income"] },
  { step: 12, title: "Profit & Loss", icon: PieChart, labelLines: ["Profit & Loss"] },
  { step: 13, title: "Reports", icon: BarChart3, labelLines: ["Reports"] },
] as const;

// Mathematically Exact Orbit Radii Percentages of container
const RX_PERCENT = 43.6; // Horizontal Radius %
const RY_PERCENT = 46.8; // Vertical Radius % for perfect vertical clearance

const WORKFLOW_13_STEPS = RAW_STEPS.map((item, idx) => {
  // -90deg places Step 1 at top-center (12 o'clock)
  const angleDeg = -90 + idx * (360 / RAW_STEPS.length);
  const angleRad = (angleDeg * Math.PI) / 180;
  const x = 50 + RX_PERCENT * Math.cos(angleRad);
  const y = 50 + RY_PERCENT * Math.sin(angleRad);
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
        {/* Real Brick Manufacturing Factory & Aggregate Yard Background */}
        <div className="absolute inset-0 h-full w-full lg:left-auto lg:right-0 lg:w-[58%] xl:w-[60%]">
          <img
            src="/marketing/factory-plant-hero.jpg"
            alt="BrickOps brick manufacturing factory plant"
            className="h-full w-full object-cover object-[65%_center] xl:object-[70%_center] opacity-35 sm:opacity-40 lg:opacity-90 xl:opacity-95 transition-opacity duration-300"
          />
          {/* Desktop Left-to-Right Warm-White Gradient Fade for Pristine Text Readability */}
          <div className="absolute inset-y-0 left-0 hidden lg:block w-48 xl:w-64 bg-gradient-to-r from-[#FAF9F7] via-[#FAF9F7]/85 to-transparent" />
          {/* Subtle Local Contrast Softening for Orbit Readability */}
          <div className="absolute inset-0 hidden lg:block bg-gradient-to-t from-[#FAF9F7]/40 via-transparent to-[#FAF9F7]/20" />
        </div>

        {/* Global Warm Left Overlay: Guarantees 100% Contrast for Headline & Copy */}
        <div className="absolute inset-y-0 left-0 w-full lg:w-[52%] bg-gradient-to-r from-[#FAF9F7] via-[#FAF9F7]/95 to-transparent" />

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
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-orange-200/90 bg-[#FFF5EE] px-3 sm:px-3.5 py-1 shadow-2xs backdrop-blur-xs w-fit">
              <Factory className="h-3.5 w-3.5 text-[#E9500E] flex-none" />
              <span className="text-[10.5px] sm:text-xs font-bold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#D9470A] leading-tight">
                BUILT FOR BRICK MANUFACTURING PLANTS
              </span>
            </div>

            {/* Main Headline */}
            <div className="mt-3.5 sm:mt-4">
              <h1 className="text-[34px] xs:text-[38px] sm:text-[44px] lg:text-[46px] xl:text-[54px] font-extrabold leading-[1.12] tracking-[-0.035em] text-[#0F1B33]">
                Manage your brick <br className="hidden sm:inline" />
                manufacturing, <br className="hidden sm:inline" />
                <span className="text-[#E9500E]">every step of the way.</span>
              </h1>
              {/* Orange Accent Bar Underneath */}
              <div className="mt-3.5 sm:mt-4 h-1 w-12 sm:w-14 rounded-full bg-[#E9500E]" />
            </div>

            {/* Supporting Description */}
            <p className="mt-3.5 sm:mt-4 max-w-[550px] text-[15px] sm:text-[16px] lg:text-[16.5px] leading-[1.6] text-slate-600 font-normal">
              Track production, materials, stock, sales, payments, labour and expenses — everything connected to keep your plant running smoothly.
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
                  className="group flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0B192C] hover:bg-[#182B4F] px-4.5 sm:px-5 xl:px-5.5 text-[13.5px] sm:text-[14px] font-bold text-white shadow-[0_4px_16px_rgba(15,27,51,0.14)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 whitespace-nowrap"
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
                  className="flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4.5 sm:px-5 xl:px-5.5 text-[13.5px] sm:text-[14px] font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 whitespace-nowrap"
                >
                  <Calendar className="h-4 w-4 text-slate-700 flex-none" />
                  <span>Book Free Demo</span>
                </Link>
              </motion.div>
            </div>

            {/* Bottom Hero Trust Points Bar (Sleek, Compact, 1 Clean Row) */}
            <div className="mt-5 sm:mt-6 pt-3.5 border-t border-slate-200/80">
              <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-3.5 lg:gap-x-3 xl:gap-x-4 gap-y-2">
                {TRUST_POINTS.map((item, idx) => (
                  <div key={item.title} className="flex items-center gap-1.5 sm:gap-2">
                    <span className={`flex h-4.5 w-4.5 sm:h-5 sm:w-5 flex-none items-center justify-center rounded-full border ${item.iconBg}`}>
                      <item.icon className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                    </span>
                    <span className="text-[11px] sm:text-[12px] font-medium text-slate-700 whitespace-nowrap">
                      {item.title}
                    </span>
                    {idx < TRUST_POINTS.length - 1 && (
                      <span className="hidden xl:inline-block h-3 w-[1px] bg-slate-300/80 ml-1" aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* RIGHT PRODUCT VISUAL COLUMN (~55% width on desktop, full width on mobile with interactive ring) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="relative lg:col-span-6 xl:col-span-6 flex flex-col items-center justify-center min-h-0"
          >
            {/* Universal Orbit Container (Mobile, Tablet & Desktop) */}
            <div className="relative w-full max-w-[355px] xs:max-w-[395px] sm:max-w-[460px] md:max-w-[480px] lg:max-w-[475px] xl:max-w-[520px] aspect-[1/1.24] xs:aspect-[1/1.2] sm:aspect-square flex items-center justify-center flex-none mx-auto my-3 sm:my-0">
              
              {/* Localized Ambient Glow behind phone & orbit */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[280px] w-[280px] xs:h-[320px] xs:w-[320px] sm:h-[390px] sm:w-[390px] md:h-[420px] md:w-[420px] xl:h-[460px] xl:w-[460px] rounded-full bg-white/85 backdrop-blur-xs shadow-[0_0_80px_rgba(255,255,255,0.95)]"
              />

              {/* Mathematically Exact SVG Orbit Ellipse */}
              <svg
                className="pointer-events-none absolute inset-0 block h-full w-full"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                {/* Dashed Base Orbit Ellipse */}
                <ellipse
                  cx="50"
                  cy="50"
                  rx={RX_PERCENT}
                  ry={RY_PERCENT}
                  stroke="#CBD5E1"
                  strokeWidth="0.45"
                  strokeDasharray="1.2 1.2"
                  opacity="0.85"
                />
                {/* Low-Opacity BrickOps Orange Directional Accent Orbit */}
                <ellipse
                  cx="50"
                  cy="50"
                  rx={RX_PERCENT}
                  ry={RY_PERCENT}
                  stroke="#E9500E"
                  strokeWidth="0.5"
                  strokeDasharray="2.5 4.5"
                  strokeDashoffset="3"
                  opacity="0.55"
                />
              </svg>

              {/* CENTRAL PHONE MOCKUP (Well-Proportioned for Web & Mobile) */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[136px] xs:w-[154px] sm:w-[195px] md:w-[205px] lg:w-[208px] xl:w-[226px] flex-none origin-center transition-transform duration-200">
                {/* Phone Outer Chassis */}
                <div className="relative rounded-[22px] xs:rounded-[26px] sm:rounded-[30px] md:rounded-[34px] xl:rounded-[36px] border-[3.5px] xs:border-[4.5px] sm:border-[5px] md:border-[5.5px] xl:border-[6px] border-[#0F1B33] bg-[#0F1B33] p-0.5 sm:p-1 shadow-[0_16px_40px_-10px_rgba(15,27,51,0.35)] sm:shadow-[0_22px_50px_-12px_rgba(15,27,51,0.38)] ring-1 ring-slate-900/10">
                  {/* Dynamic Island / Notch */}
                  <div className="absolute left-1/2 top-1 sm:top-1.5 z-30 h-1.5 xs:h-2 sm:h-2.5 xl:h-3 w-10 xs:w-12 sm:w-14 xl:w-18 -translate-x-1/2 rounded-full bg-[#0F1B33]">
                    <div className="absolute right-1 sm:right-1.5 top-0.5 h-1 sm:h-1.5 w-1 sm:w-1.5 rounded-full bg-slate-800" />
                  </div>

                  {/* Phone Screen Container */}
                  <div className="relative overflow-hidden rounded-[18px] xs:rounded-[22px] sm:rounded-[25px] xl:rounded-[28px] bg-slate-50 text-slate-900 pb-1.5 sm:pb-2.5 pt-1.5 sm:pt-3 font-sans">
                    
                    {/* Status Bar */}
                    <div className="flex items-center justify-between px-2 xs:px-2.5 sm:px-3.5 py-0.5 text-[6px] xs:text-[7px] sm:text-[7.5px] xl:text-[8px] font-bold text-slate-700">
                      <span>9:41</span>
                      <div className="flex items-center gap-1">
                        <span className="h-1 sm:h-1.5 w-1 sm:w-1.5 rounded-full bg-emerald-500" />
                        <span className="text-[5.5px] xs:text-[6.5px] sm:text-[7px] xl:text-[7.5px] font-bold text-slate-500">5G</span>
                      </div>
                    </div>

                    {/* App Header Bar */}
                    <div className="mt-0.5 flex items-center justify-between border-b border-slate-200/80 bg-white px-1.5 xs:px-2 sm:px-3 xl:px-3.5 py-1 sm:py-1.5 shadow-2xs">
                      <div>
                        <p className="text-[7.5px] xs:text-[8.5px] sm:text-[9.5px] xl:text-[10.5px] font-black tracking-tight text-[#0F1B33]">BRICKOPS</p>
                        <p className="text-[5px] xs:text-[5.5px] sm:text-[6.5px] xl:text-[7px] font-medium text-slate-500">Plant Overview</p>
                      </div>
                      <button type="button" aria-label="Notifications" className="flex h-4 w-4 xs:h-5 xs:w-5 sm:h-5.5 sm:w-5.5 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
                        <Bell className="h-2.5 w-2.5 xs:h-3 xs:w-3 sm:h-3 sm:w-3 text-slate-700" />
                      </button>
                    </div>

                    {/* App Live Production Visual Card */}
                    <div className="p-1 xs:p-1.5 sm:p-1.5 xl:p-2">
                      <div className="rounded-lg xs:rounded-xl border border-slate-200 bg-white p-1 xs:p-1.5 sm:p-1.5 xl:p-2 shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-0.5 xs:pb-1 sm:pb-1">
                          <div>
                            <p className="text-[5.5px] xs:text-[6px] sm:text-[7px] xl:text-[7.5px] font-bold uppercase text-slate-400">Today&apos;s Production</p>
                            <p className="text-[8.5px] xs:text-[10px] sm:text-[11.5px] xl:text-[12.5px] font-black text-[#0F1B33]">48,500 Bricks</p>
                          </div>
                          <span className="rounded bg-emerald-50 px-1 xs:px-1.5 py-0.5 text-[5.5px] xs:text-[6.5px] sm:text-[7px] xl:text-[7.5px] font-bold text-emerald-700">
                            +12.4% <span className="hidden xs:inline text-[5px] xs:text-[5.5px] sm:text-[6px] font-normal text-emerald-600">vs yesterday</span>
                          </span>
                        </div>
                        <div className="mt-0.5 xs:mt-1 sm:mt-1 grid grid-cols-2 gap-0.5 xs:gap-1 sm:gap-1 text-[5.5px] xs:text-[6.5px] sm:text-[7.5px] xl:text-[8px]">
                          <div className="rounded bg-slate-50 p-0.5 xs:p-1 sm:p-1">
                            <span className="text-slate-500">Raw Materials</span>
                            <p className="font-bold text-slate-800">124 Ton</p>
                          </div>
                          <div className="rounded bg-orange-50/70 p-0.5 xs:p-1 sm:p-1">
                            <span className="text-orange-700">Brick Stock</span>
                            <p className="font-bold text-[#D9470A]">1,85,400</p>
                          </div>
                        </div>
                      </div>

                      {/* Phone App Quick Access Grid */}
                      <p className="mt-1 xs:mt-1.5 sm:mt-1.5 px-0.5 text-[5.5px] xs:text-[6.5px] sm:text-[7px] xl:text-[7.5px] font-bold uppercase tracking-wider text-slate-400">
                        Quick Access
                      </p>
                      <div className="mt-0.5 xs:mt-1 grid grid-cols-3 gap-0.5 xs:gap-1 sm:gap-1">
                        {[
                          { name: "Production", icon: Factory, color: "bg-orange-50 text-[#E9500E] border-orange-200" },
                          { name: "Materials", icon: Package, color: "bg-blue-50 text-blue-700 border-blue-200" },
                          { name: "Stock", icon: Boxes, color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                          { name: "Sales", icon: ShoppingCart, color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                          { name: "Payments", icon: Wallet, color: "bg-rose-50 text-rose-700 border-rose-200" },
                          { name: "Reports", icon: BarChart3, color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
                        ].map((mod) => (
                          <div
                            key={mod.name}
                            className={`flex flex-col items-center justify-center rounded xs:rounded-lg border p-0.5 xs:p-1 sm:p-1 xl:p-1.5 text-center shadow-2xs transition-transform ${mod.color}`}
                          >
                            <mod.icon className="h-2 w-2 xs:h-2.5 xs:w-2.5 sm:h-2.5 sm:w-2.5 xl:h-3 xl:w-3 mb-0.5" />
                            <span className="text-[5px] xs:text-[5.5px] sm:text-[6.5px] xl:text-[7.5px] font-bold leading-tight">{mod.name}</span>
                          </div>
                        ))}
                      </div>

                      {/* Bottom Connected System Banner */}
                      <div className="mt-1 xs:mt-1.5 sm:mt-1.5 flex items-center justify-between rounded xs:rounded-lg bg-slate-100 px-1 xs:px-1.5 sm:px-2 py-0.5 sm:py-0.5 text-[5.5px] xs:text-[6.5px] sm:text-[7px] xl:text-[7.5px] font-semibold text-slate-700">
                        <div className="flex items-center gap-1 sm:gap-1.5">
                          <span className="h-1 w-1 sm:h-1.5 sm:w-1.5 rounded-full bg-emerald-500" />
                          <span>1 Plant Connected</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 13 WORKFLOW NODES — MATHEMATICALLY PRECISE ELLIPTICAL PLACEMENT (ALL SCREENS) */}
              <div className="block">
                {WORKFLOW_13_STEPS.map((item, idx) => (
                  <div
                    key={`${item.title}-${item.step}-${idx}`}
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
                      <div className="relative flex h-7 w-7 xs:h-8 xs:w-8 sm:h-7.5 sm:w-7.5 md:h-8 md:w-8 lg:h-8 lg:w-8 xl:h-9 xl:w-9 items-center justify-center rounded-full border border-slate-200/90 bg-white shadow-[0_2px_8px_rgba(15,27,51,0.08)] transition-all duration-200 group-hover:border-orange-300 group-hover:shadow-[0_4px_14px_rgba(233,80,14,0.18)]">
                        {/* BrickOps Orange Step Badge */}
                        <span className="absolute -top-1 -right-1 xs:-top-1.5 xs:-right-1.5 z-10 flex h-3.5 w-3.5 xs:h-4 xs:w-4 sm:h-4 sm:w-4 xl:h-4.5 xl:w-4.5 items-center justify-center rounded-full bg-[#E9500E] text-[6.5px] xs:text-[7.5px] sm:text-[7.5px] lg:text-[8px] xl:text-[8.5px] font-black text-white shadow-2xs border border-white sm:border-2">
                          {item.step}
                        </span>
                        {/* Node Icon */}
                        <item.icon className="h-3.5 w-3.5 xs:h-4 xs:w-4 sm:h-3.5 sm:w-3.5 lg:h-4 lg:w-4 xl:h-4.5 xl:w-4.5 text-slate-700 group-hover:text-[#E9500E] transition-colors" />
                      </div>
                      
                      {/* Crisp Clean Label Badge */}
                      <div className="mt-0.5 sm:mt-0.5 flex flex-col items-center justify-center rounded border border-slate-200/80 bg-white/95 backdrop-blur-2xs px-1 py-0.5 shadow-2xs max-w-[46px] xs:max-w-[54px] sm:max-w-[62px] md:max-w-[66px] xl:max-w-[72px]">
                        {item.labelLines.map((line) => (
                          <span
                            key={line}
                            className="block text-[6.5px] xs:text-[7.5px] sm:text-[7px] md:text-[7.5px] xl:text-[8.5px] font-bold leading-[1.15] text-[#0F1B33] whitespace-nowrap text-center"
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

          </motion.div>

        </div>
      </div>
    </section>
  );
}
