"use client";

import Link from "next/link";
import { motion, Variants } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Factory,
  Play,
  ShieldCheck,
  TrendingUp,
  Users
} from "lucide-react";

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.04
    }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: "easeOut"
    }
  }
};

const visualVariants: Variants = {
  hidden: { opacity: 0, scale: 0.985 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.55,
      ease: "easeOut"
    }
  }
};

export function PremiumHero() {
  return (
    <section className="relative isolate overflow-hidden bg-[#FAF9F6] border-b border-slate-200/80">
      <div className="relative mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-7 xl:pt-8 pb-10 sm:pb-14 lg:pb-16">
        <div className="lg:grid lg:grid-cols-12 lg:gap-8 xl:gap-12 lg:items-center">
          {/* Left Content Column */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-6 xl:col-span-6 z-10"
          >
            {/* Eyebrow */}
            <motion.p
              variants={itemVariants}
              className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-[#E9500E] mb-3 sm:mb-4"
            >
              Built specifically for Bricks manufacturing plants
            </motion.p>

            {/* Main Headline */}
            <motion.h1
              variants={itemVariants}
              className="text-[36px] sm:text-[46px] lg:text-[50px] xl:text-[56px] font-extrabold text-[#0F1B33] leading-[1.08] tracking-[-0.035em]"
            >
              Run your Bricks plant from{" "}
              <span className="text-[#E9500E]">one simple platform.</span>
            </motion.h1>

            {/* Supporting Copy */}
            <motion.p
              variants={itemVariants}
              className="mt-4 sm:mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-[560px]"
            >
              Manage production, raw materials, finished stock, sales,
              customer/vendor dues, labour, expenses and reports — all in one
              connected system built for Bricks manufacturing plants.
            </motion.p>

            {/* CTA Group */}
            <motion.div
              variants={itemVariants}
              className="mt-7 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5"
            >
              {/* Primary CTA */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/register?plan=FREE"
                  className="inline-flex h-[50px] sm:h-[52px] w-full sm:w-auto items-center justify-center rounded-xl bg-[#E9500E] px-6 text-sm sm:text-base font-bold text-white shadow-xs transition-colors hover:bg-[#D9470A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9500E] focus-visible:ring-offset-2"
                >
                  <span>Start Free</span>
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </motion.div>

              {/* Secondary CTA */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <a
                  href="https://youtu.be/bc1BbvlWmNY"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-[50px] sm:h-[52px] w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-[#0F1B33] px-5 text-sm sm:text-base font-bold text-white shadow-xs transition-colors hover:bg-[#1A2C50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F1B33] focus-visible:ring-offset-2"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white">
                    <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
                  </span>
                  <span>Watch Demo</span>
                </a>
              </motion.div>

              {/* Tertiary CTA */}
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/book-demo"
                  className="inline-flex h-[50px] sm:h-[52px] w-full sm:w-auto items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm sm:text-base font-bold text-[#0F1B33] shadow-xs transition-colors hover:bg-slate-50 hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2"
                >
                  <span>Book Free Demo</span>
                </Link>
              </motion.div>
            </motion.div>

            {/* Supporting Benefits */}
            <motion.div
              variants={itemVariants}
              className="mt-8 pt-6 border-t border-slate-200/70 flex flex-wrap items-center gap-y-3.5 gap-x-5 sm:gap-x-7"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-orange-100/70 text-[#E9500E]">
                  <Factory className="h-4 w-4" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#0F1B33]">
                  Plant-Focused Workflows
                </span>
              </div>

              <div className="hidden sm:block h-4 w-px bg-slate-300/60" aria-hidden />

              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-emerald-100/70 text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#0F1B33]">
                  Role-Based Access
                </span>
              </div>

              <div className="hidden sm:block h-4 w-px bg-slate-300/60" aria-hidden />

              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-indigo-100/70 text-indigo-700">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#0F1B33]">
                  Real-time Reports
                </span>
              </div>
            </motion.div>
          </motion.div>

          {/* Right Visual Column */}
          <motion.div
            variants={visualVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-6 xl:col-span-6 mt-8 lg:mt-0 relative"
          >
            <div className="relative overflow-hidden rounded-2xl lg:rounded-3xl border border-slate-200/80 bg-slate-100 shadow-xl shadow-slate-900/5">
              <img
                src="/marketing/flyash-hero.webp"
                alt="Brick manufacturing plant with brick-making machinery and finished bricks"
                fetchPriority="high"
                decoding="async"
                className="h-[280px] sm:h-[380px] lg:h-[440px] xl:h-[480px] w-full object-cover object-[55%_center]"
              />
              {/* Subtle gradient overlay for smooth desktop blending */}
              <div
                className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-[#FAF9F6] via-[#FAF9F6]/30 to-transparent hidden lg:block"
                aria-hidden
              />
              <div
                className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#FAF9F6]/50 to-transparent lg:hidden"
                aria-hidden
              />
            </div>
          </motion.div>
        </div>

        {/* Slim Trust / Stats Bar */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="mt-10 sm:mt-12 lg:mt-14"
        >
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 lg:p-6 shadow-xs">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 divide-y-0">
              {/* Stat 1 */}
              <div className="flex items-center gap-3 sm:gap-3.5 p-1">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-orange-50 text-[#E9500E] ring-1 ring-orange-100">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-[#0F1B33] tracking-tight">
                    250+
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-slate-500">
                    Bricks Plants
                  </div>
                </div>
              </div>

              {/* Stat 2 */}
              <div className="flex items-center gap-3 sm:gap-3.5 p-1 lg:pl-4 lg:border-l lg:border-slate-200/60">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-[#0F1B33] tracking-tight">
                    100%
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-slate-500">
                    End-to-End Visibility
                  </div>
                </div>
              </div>

              {/* Stat 3 */}
              <div className="flex items-center gap-3 sm:gap-3.5 p-1 lg:pl-4 lg:border-l lg:border-slate-200/60">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-[#0F1B33] tracking-tight">
                    99.9%
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-slate-500">
                    Report Accuracy
                  </div>
                </div>
              </div>

              {/* Stat 4 */}
              <div className="flex items-center gap-3 sm:gap-3.5 p-1 lg:pl-4 lg:border-l lg:border-slate-200/60">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-purple-50 text-purple-600 ring-1 ring-purple-100">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-black text-[#0F1B33] tracking-tight">
                    2–3 Hours
                  </div>
                  <div className="text-xs sm:text-sm font-medium text-slate-500">
                    Saved Every Day
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
