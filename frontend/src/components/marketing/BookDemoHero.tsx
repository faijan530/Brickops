"use client";

import Image from "next/image";
import {
  Factory,
  Boxes,
  Users,
  TrendingUp,
  Calendar,
  ArrowUpRight,
  Sparkles,
  Zap,
  ShieldCheck,
  Smartphone,
  Flame,
  Check
} from "lucide-react";

export function BookDemoHero() {
  return (
    <div className="flex flex-col">
      {/* Eyebrow badge */}
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4EE] border border-[#FFD9C6] px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#E9500E] shadow-2xs">
          <Flame className="h-3.5 w-3.5 text-[#E9500E]" />
          BRICK PLANT MANAGEMENT APP
        </span>
      </div>

      {/* Main headline */}
      <h1 className="mt-3 text-3xl font-black tracking-[-0.035em] text-[#0F1B33] sm:text-4xl lg:text-[46px] sm:leading-[1.12] lg:leading-[1.08]">
        Plant Par Nahi Ho?<br />
        Phir Bhi <span className="relative inline-block text-[#E9500E]">
          Sab Hisaab
          <span className="absolute -bottom-1 left-0 right-0 h-1.5 bg-gradient-to-r from-orange-400 to-amber-400 opacity-40 rounded-full" />
        </span><br />
        Pata Ho.
      </h1>

      {/* Subtitles list with dots */}
      <div className="mt-3 text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
        <p className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="font-bold text-[#0F1B33]">Production</span>
          <span className="text-orange-300">•</span>
          <span className="font-bold text-[#0F1B33]">Stock</span>
          <span className="text-orange-300">•</span>
          <span className="font-bold text-[#0F1B33]">Sales</span>
          <span className="text-orange-300">•</span>
          <span className="font-bold text-[#0F1B33]">Udhaari</span>
          <span className="text-orange-300">•</span>
          <span className="font-bold text-[#0F1B33]">Purchase</span>
          <span className="text-orange-300">•</span>
          <span className="font-bold text-[#0F1B33]">Labour</span>
        </p>
        <p className="mt-1 text-slate-500 font-medium">
          Expenses • Profit — <span className="font-extrabold text-[#E9500E] bg-orange-50 px-1.5 py-0.5 rounded">Sab phone par. Roz.</span>
        </p>
      </div>

      {/* Premium Visual Stage: Phone Mockup with Factory Backdrop & Feature Cards */}
      <div className="relative mt-6 sm:mt-7 rounded-3xl border border-slate-200/80 bg-gradient-to-b from-[#FDFCFB] via-white to-[#F8F7F4] p-4 sm:p-6 shadow-[0_16px_40px_rgba(15,27,51,0.04)] overflow-hidden">
        {/* Subtle decorative background plant illustration / gradient glow */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gradient-to-br from-orange-300/20 to-amber-200/10 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-10 -bottom-10 h-64 w-64 rounded-full bg-gradient-to-tr from-emerald-300/15 to-teal-200/5 blur-3xl"
        />

        <div className="relative grid grid-cols-1 md:grid-cols-[290px_1fr] items-center gap-6 lg:gap-7">
          {/* LEFT: Phone Mockup Container */}
          <div className="relative mx-auto w-full max-w-[290px]">
            {/* Ambient Shadow glow */}
            <div className="absolute inset-4 rounded-[40px] bg-gradient-to-tr from-orange-500/20 via-amber-400/20 to-emerald-500/20 blur-xl -z-10" />

            {/* Realistic iPhone Titanium Frame */}
            <div className="relative rounded-[42px] border-[8px] border-[#1C2029] bg-[#0E121B] p-2.5 shadow-[0_25px_60px_rgba(15,27,51,0.30)] ring-1 ring-slate-700/50">
              {/* Glass Sheen overlay */}
              <div className="pointer-events-none absolute inset-0 rounded-[34px] bg-gradient-to-br from-white/10 via-transparent to-transparent z-30" />

              {/* Dynamic Island */}
              <div className="absolute left-1/2 top-3.5 h-4.5 w-24 -translate-x-1/2 rounded-full bg-black flex items-center justify-between px-2.5 z-40 ring-1 ring-white/10">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <div className="h-2 w-2 rounded-full bg-slate-900 ring-1 ring-slate-800" />
              </div>

              {/* Screen Content */}
              <div className="relative overflow-hidden rounded-[30px] bg-[#F8FAFC] pt-5.5 pb-2 text-[10px] text-slate-800 select-none shadow-inner">
                {/* App Bar */}
                <div className="flex items-center justify-between border-b border-slate-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
                  <div className="flex items-center gap-1.5">
                    <div className="h-4 w-4 rounded-md bg-gradient-to-br from-[#FF7A29] to-[#E9500E] flex items-center justify-center text-white text-[9px] font-black shadow-xs">
                      B
                    </div>
                    <span className="font-black tracking-tight text-[#0F1B33] text-[12px]">BrickOps</span>
                  </div>
                  <div className="flex items-center gap-1 bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded-full text-[8px] border border-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live Plant
                  </div>
                </div>

                {/* Overview Header */}
                <div className="px-3 pt-2.5 pb-1 flex items-center justify-between">
                  <span className="font-extrabold text-[#0F1B33] text-[11px] tracking-tight">Today&apos;s Overview</span>
                  <span className="flex items-center gap-1 rounded-md bg-white border border-slate-200/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 shadow-2xs">
                    <Calendar className="h-2.5 w-2.5 text-[#E9500E]" /> 17 May 2025
                  </span>
                </div>

                {/* 2x2 Metric Cards */}
                <div className="grid grid-cols-2 gap-1.5 px-3 pt-1.5">
                  {/* Today's Production */}
                  <div className="rounded-xl bg-gradient-to-br from-[#FF7A29] to-[#E9500E] p-2.5 text-white shadow-xs">
                    <p className="text-[8px] font-extrabold text-orange-100 uppercase tracking-wider">Today&apos;s Production</p>
                    <p className="mt-0.5 text-[14px] font-black leading-tight tracking-tight">24,500</p>
                    <p className="text-[8px] font-semibold text-orange-100">Bricks</p>
                  </div>

                  {/* Finished Stock */}
                  <div className="rounded-xl bg-gradient-to-br from-[#10B981] to-[#059669] p-2.5 text-white shadow-xs">
                    <p className="text-[8px] font-extrabold text-emerald-100 uppercase tracking-wider">Finished Stock</p>
                    <p className="mt-0.5 text-[14px] font-black leading-tight tracking-tight">1,28,000</p>
                    <p className="text-[8px] font-semibold text-emerald-100">Bricks</p>
                  </div>

                  {/* Raw Material Stock */}
                  <div className="rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0369A1] p-2.5 text-white shadow-xs">
                    <p className="text-[8px] font-extrabold text-sky-100 uppercase tracking-wider">Raw Material</p>
                    <p className="mt-0.5 text-[14px] font-black leading-tight tracking-tight">345</p>
                    <p className="text-[8px] font-semibold text-sky-100">MT In Stock</p>
                  </div>

                  {/* Customer Due */}
                  <div className="rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] p-2.5 text-white shadow-xs">
                    <p className="text-[8px] font-extrabold text-purple-100 uppercase tracking-wider">Customer Due</p>
                    <p className="mt-0.5 text-[14px] font-black leading-tight tracking-tight">₹ 3,42,500</p>
                    <p className="text-[8px] font-semibold text-purple-100">Pending</p>
                  </div>
                </div>

                {/* Sales & Expense Row */}
                <div className="grid grid-cols-2 gap-1.5 px-3 pt-2">
                  <div className="rounded-lg border border-slate-200/90 bg-white p-2 shadow-2xs">
                    <span className="text-[8px] font-semibold text-slate-500">Today&apos;s Sales</span>
                    <p className="font-black text-[#0F1B33] text-[12px]">₹ 1,85,400</p>
                  </div>
                  <div className="rounded-lg border border-slate-200/90 bg-white p-2 shadow-2xs">
                    <span className="text-[8px] font-semibold text-slate-500">Today&apos;s Expense</span>
                    <p className="font-black text-rose-600 text-[12px]">₹ 18,400</p>
                  </div>
                </div>

                {/* Today's Profit Card with Chart */}
                <div className="mx-3 mt-2 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50/80 p-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-black text-emerald-800 uppercase tracking-wider">Today&apos;s Net Profit</span>
                    <span className="flex items-center gap-0.5 text-[9px] font-black text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded-full">
                      <ArrowUpRight className="h-2.5 w-2.5" /> +12.4%
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <p className="text-[15px] font-black text-emerald-700 leading-none">₹ 1,67,000</p>
                    {/* High-def sparkline */}
                    <svg className="h-4.5 w-16 text-emerald-600" viewBox="0 0 50 15" fill="none">
                      <path d="M0 12 L10 10 L20 13 L30 6 L40 8 L50 2" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>
                  </div>
                </div>

                {/* Bottom App Nav */}
                <div className="mt-2.5 grid grid-cols-4 border-t border-slate-200 bg-white pt-1.5 pb-0.5 text-center text-[7px] font-bold text-slate-400">
                  <div className="text-[#E9500E] font-black">Dashboard</div>
                  <div>Production</div>
                  <div>Stock</div>
                  <div>More</div>
                </div>
              </div>
            </div>

            {/* Floating Trust Pill Badge */}
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap rounded-full bg-white/95 border border-slate-200/90 px-3 py-1 text-[10px] font-extrabold text-[#0F1B33] shadow-md flex items-center gap-1.5 backdrop-blur-xs">
              <Zap className="h-3 w-3 text-amber-500 fill-amber-500" />
              <span>Real-Time Plant Sync</span>
            </div>
          </div>

          {/* RIGHT: 4 Premium Feature Callout Cards */}
          <div className="flex flex-col gap-3">
            {features.map(({ title, desc, tag, iconTone, icon: Icon }) => (
              <div
                key={title}
                className="group relative flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-[0_4px_16px_rgba(15,27,51,0.03)] transition-all hover:border-[#E9500E]/40 hover:shadow-[0_8px_24px_rgba(233,80,14,0.08)] hover:-translate-y-0.5"
              >
                <div className={`flex h-10 w-10 sm:h-11 sm:w-11 flex-none items-center justify-center rounded-xl shadow-xs transition-transform group-hover:scale-105 ${iconTone}`}>
                  <Icon className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-black text-[#0F1B33] group-hover:text-[#E9500E] transition-colors">
                      {title}
                    </h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600">
                      {tag}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] sm:text-xs text-slate-600 font-medium leading-snug">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick reassurance trust badges */}
      <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-3 sm:gap-5 text-[11px] font-bold text-slate-600">
        <span className="flex items-center gap-1.5 text-[#0F1B33]">
          <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" /> Works on any Android & iOS
        </span>
        <span className="flex items-center gap-1.5 text-[#0F1B33]">
          <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" /> 100% Hindi + English Support
        </span>
        <span className="flex items-center gap-1.5 text-[#0F1B33]">
          <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" /> 5-Minute Quick Setup
        </span>
      </div>
    </div>
  );
}

const features = [
  {
    title: "Today's Production",
    desc: "Know what was produced today across every press, mixer and kiln.",
    tag: "⚡ Live Shift Data",
    icon: Factory,
    iconTone: "bg-gradient-to-br from-[#FFF4EE] to-[#FFE5D6] text-[#E9500E] border border-orange-200/60"
  },
  {
    title: "Live Stock",
    desc: "Know raw material & finished stock balance in real-time.",
    tag: "📦 Auto-Deducted",
    icon: Boxes,
    iconTone: "bg-gradient-to-br from-emerald-50 to-teal-50 text-emerald-700 border border-emerald-200/60"
  },
  {
    title: "Customer Dues",
    desc: "Know exactly who owes you money with 1-click WhatsApp reminders.",
    tag: "💰 Instant Udhaari",
    icon: Users,
    iconTone: "bg-gradient-to-br from-purple-50 to-indigo-50 text-purple-700 border border-purple-200/60"
  },
  {
    title: "Expenses & Profit",
    desc: "Know where every rupee goes and see daily net profit in your pocket.",
    tag: "📊 Real-Time P&L",
    icon: TrendingUp,
    iconTone: "bg-gradient-to-br from-sky-50 to-blue-50 text-blue-700 border border-sky-200/60"
  }
];
