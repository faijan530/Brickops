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
          {/* Subtle Local Contrast Softening for Visual Readability */}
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



        </div>
      </div>
    </section>
  );
}
