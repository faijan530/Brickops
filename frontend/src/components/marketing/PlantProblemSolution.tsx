"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  CircleDollarSign,
  Clock,
  Factory,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  MessageCircle,
  NotebookTabs,
  PackageCheck,
  ShieldCheck,
  TrendingUp,
  UserRound,
  X
} from "lucide-react";

const scatteredSources = [
  {
    title: "REGISTERS",
    line1: "Physical books",
    line2: "and entries",
    icon: NotebookTabs,
    iconTone: "bg-orange-50 text-[#E9500E] ring-orange-200/60"
  },
  {
    title: "EXCEL",
    line1: "Separate sheets",
    line2: "and versions",
    icon: FileSpreadsheet,
    iconTone: "bg-emerald-50 text-emerald-600 ring-emerald-200/60"
  },
  {
    title: "WHATSAPP",
    line1: "Updates in chats,",
    line2: "hard to reconcile",
    icon: MessageCircle,
    iconTone: "bg-emerald-50 text-emerald-600 ring-emerald-200/60"
  },
  {
    title: "PAPER NOTES",
    line1: "Payments, dues",
    line2: "and calculations",
    icon: FileText,
    iconTone: "bg-slate-100 text-slate-600 ring-slate-200/80"
  }
] as const;

const connectedSteps = [
  {
    titleLine1: "PRODUCTION",
    titleLine2: "",
    subLine1: "Today's",
    subLine2: "recorded output",
    icon: Factory,
    isSquare: true
  },
  {
    titleLine1: "RAW",
    titleLine2: "MATERIALS",
    subLine1: "Purchases and",
    subLine2: "consumption",
    icon: Boxes,
    isSquare: true
  },
  {
    titleLine1: "FINISHED",
    titleLine2: "STOCK",
    subLine1: "Current",
    subLine2: "recorded stock",
    icon: PackageCheck,
    isSquare: true
  },
  {
    titleLine1: "SALES /",
    titleLine2: "PAYMENTS",
    subLine1: "Sales, collections",
    subLine2: "and dues",
    icon: IndianRupee,
    isSquare: false
  }
] as const;

const ownerQuestions = [
  {
    number: "01",
    question: "How much production happened today?",
    description: "See today's recorded production in real time.",
    answerLabel: "TODAY'S PRODUCTION",
    answerValue: "12,450",
    answerUnit: "Units",
    icon: Factory,
    tone: "orange",
    previewType: "chart"
  },
  {
    number: "02",
    question: "How much finished stock do we have?",
    description: "Know your current recorded stock position.",
    answerLabel: "FINISHED STOCK",
    answerValue: "18,720",
    answerUnit: "Units",
    capacityText: "80% of capacity",
    icon: PackageCheck,
    tone: "amber",
    previewType: "stock"
  },
  {
    number: "03",
    question: "How much do customers owe us?",
    description: "Review customer outstanding and collections.",
    answerLabel: "CUSTOMER OUTSTANDING",
    answerValue: "₹24,85,000",
    invoiceCount: "12 Invoices",
    detailsLink: "/features/sales-and-billing",
    icon: UserRound,
    tone: "emerald",
    previewType: "receivables"
  },
  {
    number: "04",
    question: "How much do we owe to vendors?",
    description: "Review vendor outstanding and payments.",
    answerLabel: "VENDOR OUTSTANDING",
    answerValue: "₹15,42,000",
    invoiceCount: "8 Invoices",
    detailsLink: "/features/customer-vendor-ledgers",
    icon: CircleDollarSign,
    tone: "orange",
    previewType: "payables"
  }
] as const;

export function PlantProblemSolution() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-white py-8 sm:py-12 lg:py-16">
      {/* Background Subtle Grid Pattern */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(15,27,51,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(15,27,51,0.025)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:linear-gradient(to_bottom,black,transparent_90%)]"
      />

      <div className="relative mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-3xl text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#D9470A] sm:text-sm">
            WHY BRICKS PLANTS NEED BRICKOPS
          </p>
          <h2 className="mt-3 text-[24px] xs:text-[28px] font-bold leading-[1.12] tracking-[-0.03em] text-[#0F1B33] sm:text-[38px] lg:text-[46px]">
            Your plant is working. <span className="block sm:inline lg:block">But the information is <span className="text-[#E9500E]">everywhere.</span></span>
          </h2>
          <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base sm:leading-7">
            Production, stock, dues and expenses often sit across registers, Excel, WhatsApp and paper notes — making it difficult for the owner to know the actual position.
          </p>
        </motion.header>

        {/* Main Comparison Container */}
        <div className="relative mt-8 sm:mt-10 grid gap-6 lg:grid-cols-2 lg:items-stretch lg:gap-8">
          {/* Left Panel — Without BrickOps */}
          <motion.article
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-[24px] xs:rounded-[28px] border border-orange-100/90 bg-[#FFF9F6] p-3.5 xs:p-5 sm:p-6 lg:p-7 shadow-xs"
          >
            <div>
              {/* Header Status Pill */}
              <div className="text-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-orange-100/80 px-3.5 py-1.5 text-xs font-bold text-[#D9470A] sm:text-sm">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#E9500E] text-white">
                    <X className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span>Without BrickOps</span>
                </div>
                <p className="mt-3 text-xs font-medium text-slate-600 sm:text-sm">
                  Scattered records. Manual checking. Slow answers.
                </p>
              </div>

              {/* 4 Fragmented Source Cards */}
              <div className="mt-6 grid grid-cols-2 gap-2 xs:gap-2.5 sm:grid-cols-4 lg:grid-cols-4">
                {scatteredSources.map(({ title, line1, line2, icon: Icon, iconTone }, idx) => (
                  <motion.div
                    key={title}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                    className="flex flex-col items-center justify-between rounded-2xl border border-slate-100 bg-white p-2.5 xs:p-3 sm:p-3.5 text-center shadow-2xs min-h-[125px] xs:min-h-[135px] sm:min-h-[145px]"
                  >
                    <span className={`flex h-9 w-9 xs:h-10 xs:w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full ring-1 ${iconTone}`}>
                      <Icon className="h-4 w-4 xs:h-4.5 xs:w-4.5 sm:h-5 sm:w-5" />
                    </span>
                    <div className="my-auto pt-2">
                      <h3 className="text-[11px] xs:text-[11.5px] sm:text-[12px] font-bold tracking-wider text-[#0F1B33]">{title}</h3>
                      <p className="mt-1 text-[10px] xs:text-[10.5px] sm:text-[11px] leading-3.5 xs:leading-4 text-slate-500">
                        {line1}
                        <br />
                        {line2}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Dotted Connector Diagram (SVG) */}
              <div className="relative my-4 hidden sm:block">
                <svg className="w-full h-10 overflow-visible" viewBox="0 0 400 40" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* 4 Vertical Lines from each card */}
                  <path d="M 50 0 L 50 20" stroke="#FDBA74" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path d="M 150 0 L 150 20" stroke="#FDBA74" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path d="M 250 0 L 250 20" stroke="#FDBA74" strokeWidth="1.5" strokeDasharray="3 3" />
                  <path d="M 350 0 L 350 20" stroke="#FDBA74" strokeWidth="1.5" strokeDasharray="3 3" />
                  {/* Converging Horizontal Line */}
                  <path d="M 50 20 L 350 20" stroke="#FDBA74" strokeWidth="1.5" strokeDasharray="3 3" />
                  {/* Center Vertical Down Line */}
                  <path d="M 200 20 L 200 40" stroke="#FDBA74" strokeWidth="1.5" strokeDasharray="3 3" />
                </svg>
              </div>

              {/* Mobile simple dotted line fallback */}
              <div className="relative my-3 flex flex-col items-center justify-center sm:hidden">
                <div className="h-6 w-px border-l-2 border-dashed border-orange-300" />
              </div>

              {/* Plant Owner Card */}
              <div className="mx-auto w-full max-w-[320px] sm:max-w-[340px] rounded-2xl border border-slate-200/80 bg-white p-3 sm:p-3.5 shadow-2xs">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 sm:h-10 sm:w-10 flex-none items-center justify-center rounded-full bg-orange-100 text-[#E9500E]">
                    <UserRound className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                  </span>
                  <div className="text-left">
                    <p className="text-xs font-bold tracking-wider text-[#0F1B33]">PLANT OWNER</p>
                    <p className="text-[11.5px] sm:text-xs text-slate-500">Trying to piece everything together</p>
                  </div>
                </div>
              </div>

              {/* Vertical Dotted Line Down */}
              <div className="relative my-3 flex flex-col items-center justify-center">
                <div className="h-6 w-px border-l-2 border-dashed border-orange-300" />
              </div>

              {/* Final Endpoint Question Box */}
              <div className="mx-auto flex w-full max-w-[320px] sm:max-w-[340px] items-center justify-center gap-2.5 rounded-2xl border border-orange-200/90 bg-[#FFF2EC] px-3.5 sm:px-4 py-2.5 sm:py-3 text-center shadow-2xs">
                <span className="flex h-6.5 w-6.5 sm:h-7 sm:w-7 flex-none items-center justify-center rounded-full bg-orange-100 text-xs sm:text-sm font-bold text-[#E9500E]">?</span>
                <span className="text-xs sm:text-sm font-bold text-[#E9500E]">“Actual position kya hai?”</span>
              </div>
            </div>
          </motion.article>

          {/* Right Panel — With BrickOps */}
          <motion.article
            initial={{ opacity: 0, x: 12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-[24px] xs:rounded-[28px] border border-emerald-100/90 bg-[#FAFDFB] p-3.5 xs:p-5 sm:p-6 lg:p-7 shadow-xs"
          >
            <div className="flex flex-col h-full justify-between">
              {/* Header Status Pill */}
              <div className="text-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100/80 px-3.5 py-1.5 text-xs font-bold text-emerald-800 sm:text-sm">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span>With BrickOps</span>
                </div>
                <p className="mt-3 text-xs font-medium text-slate-600 sm:text-sm">
                  Recorded operations connected into one operating picture.
                </p>
              </div>

              {/* Desktop Connected Workflow */}
              <div className="my-6 hidden lg:flex lg:items-start lg:justify-between px-0.5">
                {connectedSteps.map(({ titleLine1, titleLine2, subLine1, subLine2, icon: Icon, isSquare }, idx) => {
                  const isLastStep = idx === connectedSteps.length - 1;
                  return (
                    <div key={titleLine1} className="contents">
                      {/* Process Node */}
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.3, delay: idx * 0.05 }}
                        className="flex flex-col items-center text-center max-w-[85px] xl:max-w-[95px] min-w-[58px]"
                      >
                        <span className={`flex h-10 w-10 xl:h-12 xl:w-12 flex-none items-center justify-center border border-emerald-100 bg-emerald-50 text-emerald-600 shadow-2xs ${isSquare ? "rounded-xl xl:rounded-2xl" : "rounded-full"}`}>
                          <Icon className="h-4 w-4 xl:h-5 xl:w-5" />
                        </span>
                        <h3 className="mt-2 text-[9.5px] xl:text-[11px] font-bold tracking-wider text-[#0F1B33] uppercase text-center leading-tight">
                          {titleLine1}
                          {titleLine2 ? <br /> : null}
                          {titleLine2}
                        </h3>
                        <p className="mt-1 text-[9px] xl:text-[10px] leading-3.5 text-slate-500 text-center">
                          {subLine1}
                          <br />
                          {subLine2}
                        </p>
                      </motion.div>

                      {/* Connecting Line Segment between nodes */}
                      {!isLastStep ? (
                        <div className="flex-1 h-0.5 bg-emerald-300 mt-5 xl:mt-6 mx-0.5 xl:mx-1 min-w-[6px]" />
                      ) : (
                        /* Connecting Line & Arrow leading into Endpoint Card */
                        <div className="flex-1 flex items-center justify-center mt-5 xl:mt-6 mx-0.5 xl:mx-1 min-w-[14px]">
                          <div className="w-full h-0.5 bg-emerald-300" />
                          <ArrowRight className="h-3.5 w-3.5 xl:h-4 xl:w-4 text-emerald-600 flex-none -ml-1" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Endpoint Card: ONE OPERATING PICTURE */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.25 }}
                  className="flex-none w-[115px] xl:w-[140px] flex flex-col items-center justify-center rounded-2xl border-2 border-emerald-200 bg-white p-2 xl:p-3.5 text-center shadow-xs min-h-[145px] xl:min-h-[165px] ml-0.5 -mt-8 xl:-mt-10"
                >
                  <span className="flex h-10 w-10 xl:h-12 xl:w-12 flex-none items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                    <BarChart3 className="h-4.5 w-4.5 xl:h-6 xl:w-6" />
                  </span>
                  <h3 className="mt-2 text-[9.5px] xl:text-[11px] font-bold tracking-wider text-[#0F1B33] uppercase leading-tight">
                    ONE OPERATING PICTURE
                  </h3>
                  <p className="mt-1 text-[9px] xl:text-[10px] font-medium leading-3.5 text-slate-600">
                    Connected records.
                    <br />
                    Clearer decisions.
                  </p>
                </motion.div>
              </div>

              {/* Mobile / Tablet Vertical Flow (< lg breakpoint) */}
              <div className="my-6 flex lg:hidden flex-col gap-2 w-full max-w-[320px] sm:max-w-[520px] mx-auto">
                {connectedSteps.map(({ titleLine1, titleLine2, subLine1, subLine2, icon: Icon, isSquare }, idx) => (
                  <div key={titleLine1} className="flex flex-col items-center">
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.3, delay: idx * 0.05 }}
                      className="w-full rounded-xl border border-slate-200/80 bg-white p-3 sm:p-3.5 flex items-center gap-3 shadow-2xs"
                    >
                      <span className={`flex h-9 w-9 flex-none items-center justify-center bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 ${isSquare ? "rounded-xl" : "rounded-full"}`}>
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <div className="text-left">
                        <h3 className="text-xs font-bold text-[#0F1B33] uppercase tracking-wider">{titleLine1} {titleLine2}</h3>
                        <p className="text-[11px] text-slate-500">{subLine1} {subLine2}</p>
                      </div>
                    </motion.div>
                    <div className="h-2.5 w-px bg-emerald-300 my-0.5" />
                  </div>
                ))}

                {/* Mobile / Tablet Endpoint Card */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.25 }}
                  className="w-full rounded-2xl border-2 border-emerald-300 bg-white p-3.5 sm:p-4 text-center shadow-xs"
                >
                  <div className="flex items-center justify-center gap-3">
                    <span className="flex h-9 w-9 sm:h-10 sm:w-10 flex-none items-center justify-center rounded-full bg-emerald-600 text-white">
                      <BarChart3 className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                    </span>
                    <div className="text-left">
                      <h3 className="text-xs font-bold text-[#0F1B33] uppercase tracking-wider">ONE OPERATING PICTURE</h3>
                      <p className="text-[11.5px] sm:text-xs font-medium text-emerald-700">Connected records. Clearer decisions.</p>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Bottom Success Banner */}
              <div className="flex items-center justify-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3 sm:p-3.5 text-center text-xs sm:text-sm font-semibold text-emerald-900 shadow-2xs">
                <span className="flex h-6.5 w-6.5 sm:h-7 sm:w-7 flex-none items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <ShieldCheck className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </span>
                <span>
                  <strong className="font-bold text-slate-900">One connected operating view.</strong>{" "}
                  <span className="text-slate-600 font-normal">Clearer decisions from recorded plant data.</span>
                </span>
              </div>
            </div>
          </motion.article>

          {/* Desktop Center Floating Right Arrow Badge */}
          <div
            aria-hidden
            className="absolute left-1/2 top-1/2 z-20 hidden h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-700 shadow-md lg:flex"
          >
            <ArrowRight className="h-4.5 w-4.5" />
          </div>
        </div>

        {/* Questions Owners Ask Every Day Section */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="mx-auto mt-14 sm:mt-20 lg:mt-24 max-w-3xl text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#D9470A] sm:text-sm">
            QUESTIONS OWNERS ASK EVERY DAY
          </p>
          <h2 className="mt-3 text-[24px] xs:text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-[#0F1B33] sm:text-[36px] lg:text-[44px]">
            Get the answers <span className="block sm:inline lg:block">without checking <span className="text-[#E9500E]">different records.</span></span>
          </h2>
          <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            BrickOps brings your production, stock, sales and payments together so you can get the answers you need in one place.
          </p>
        </motion.header>

        {/* 4 Compact Question Cards Grid */}
        <div className="mt-8 sm:mt-10 grid grid-cols-1 gap-4 xs:gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1 — Production */}
          <motion.article
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: 0 }}
            className="flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-4 xs:p-5 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-[#FFF2EC] text-[#E9500E]">
                  <TrendingUp className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </span>
                <span className="flex h-6.5 w-7.5 sm:h-7 sm:w-8 items-center justify-center rounded-xl bg-[#FFF2EC] text-xs font-bold text-[#E9500E]">
                  01
                </span>
              </div>
              <h3 className="mt-4 sm:mt-5 text-[16px] sm:text-[17px] font-bold leading-snug tracking-tight text-[#0F1B33]">
                How much production happened today?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                See today's recorded production in real time.
              </p>
            </div>

            {/* Production Answer Card */}
            <div className="mt-5 sm:mt-6 rounded-2xl border border-orange-100/70 bg-[#FFF8F5] p-3.5 sm:p-4 relative overflow-hidden">
              <p className="text-[10.5px] sm:text-[11px] font-bold tracking-wider text-[#D9470A] uppercase">
                TODAY'S PRODUCTION
              </p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-xl sm:text-2xl font-bold text-[#0F1B33]">12,450</span>
                <span className="text-xs font-medium text-slate-500">Units</span>
              </div>
              {/* SVG Sparkline Area Chart */}
              <div className="mt-3 relative h-11 w-full overflow-hidden">
                <svg className="w-full h-full overflow-visible" viewBox="0 0 240 45" preserveAspectRatio="none" fill="none">
                  <defs>
                    <linearGradient id="prodGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E9500E" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#E9500E" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {/* Subtle Dotted Baseline */}
                  <path
                    d="M 5 38 L 235 38"
                    stroke="#FED7AA"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    strokeOpacity="0.7"
                  />
                  {/* Gradient Area Fill */}
                  <path
                    d="M 5 38 C 25 34, 45 35, 65 28 C 85 22, 105 27, 125 20 C 145 14, 165 19, 185 11 C 205 5, 220 9, 235 5 L 235 45 L 5 45 Z"
                    fill="url(#prodGrad)"
                  />
                  {/* Wavy Sparkline Curve */}
                  <path
                    d="M 5 38 C 25 34, 45 35, 65 28 C 85 22, 105 27, 125 20 C 145 14, 165 19, 185 11 C 205 5, 220 9, 235 5"
                    stroke="#E9500E"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  {/* Peak End Dot */}
                  <circle cx="235" cy="5" r="3.5" fill="#E9500E" stroke="#FFFFFF" strokeWidth="1" />
                </svg>
              </div>
            </div>
          </motion.article>

          {/* Card 2 — Finished Stock */}
          <motion.article
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: 0.06 }}
            className="flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-4 xs:p-5 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-[#FFF2EC] text-[#E9500E]">
                  <PackageCheck className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </span>
                <span className="flex h-6.5 w-7.5 sm:h-7 sm:w-8 items-center justify-center rounded-xl bg-[#FFF2EC] text-xs font-bold text-[#E9500E]">
                  02
                </span>
              </div>
              <h3 className="mt-4 sm:mt-5 text-[16px] sm:text-[17px] font-bold leading-snug tracking-tight text-[#0F1B33]">
                How much finished stock do we have?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Know your current recorded stock position.
              </p>
            </div>

            {/* Finished Stock Answer Card */}
            <div className="mt-5 sm:mt-6 rounded-2xl border border-orange-100/70 bg-[#FFF8F5] p-3.5 sm:p-4 relative min-h-[120px] sm:min-h-[125px] flex flex-col justify-between">
              <div>
                <p className="text-[10.5px] sm:text-[11px] font-bold tracking-wider text-[#D9470A] uppercase pr-12">
                  FINISHED STOCK
                </p>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-xl sm:text-2xl font-bold text-[#0F1B33]">18,720</span>
                  <span className="text-xs font-medium text-slate-500">Units</span>
                </div>
              </div>

              {/* Stacked Brick Graphic on Right */}
              <div className="absolute right-3.5 top-3.5 flex flex-col items-end opacity-85">
                <div className="flex gap-0.5">
                  <div className="w-3.5 h-2 bg-orange-300 rounded-[1px]" />
                  <div className="w-3.5 h-2 bg-orange-400 rounded-[1px]" />
                </div>
                <div className="flex gap-0.5 mt-0.5">
                  <div className="w-3 h-2 bg-orange-400 rounded-[1px]" />
                  <div className="w-3 h-2 bg-orange-500 rounded-[1px]" />
                  <div className="w-3 h-2 bg-orange-300 rounded-[1px]" />
                </div>
              </div>

              {/* Progress Bar & Subtext */}
              <div className="mt-3">
                <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                  <div className="h-full w-[80%] rounded-full bg-emerald-500" />
                </div>
                <p className="mt-1.5 text-[10.5px] sm:text-[11px] font-bold text-emerald-600">
                  80% of capacity
                </p>
              </div>
            </div>
          </motion.article>

          {/* Card 3 — Customer Outstanding */}
          <motion.article
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: 0.12 }}
            className="flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-4 xs:p-5 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <UserRound className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </span>
                <span className="flex h-6.5 w-7.5 sm:h-7 sm:w-8 items-center justify-center rounded-xl bg-emerald-50 text-xs font-bold text-emerald-600">
                  03
                </span>
              </div>
              <h3 className="mt-4 sm:mt-5 text-[16px] sm:text-[17px] font-bold leading-snug tracking-tight text-[#0F1B33]">
                How much do customers owe us?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Review customer outstanding and collections.
              </p>
            </div>

            {/* Customer Outstanding Answer Card */}
            <div className="mt-5 sm:mt-6 rounded-2xl border border-emerald-100/70 bg-[#F2FBF6] p-3.5 sm:p-4 relative min-h-[120px] sm:min-h-[125px] flex flex-col justify-between">
              <div>
                <p className="text-[10.5px] sm:text-[11px] font-bold tracking-wider text-emerald-700 uppercase pr-10">
                  CUSTOMER OUTSTANDING
                </p>
                <p className="mt-2 text-xl sm:text-2xl font-bold text-[#0F1B33]">
                  ₹24,85,000
                </p>
                <p className="mt-1 text-xs text-slate-500 font-medium">
                  12 Invoices
                </p>
              </div>

              {/* Invoice Green Graphic Badge on Right */}
              <div className="absolute right-3.5 top-4 flex h-9 w-8 sm:h-10 sm:w-9 flex-col items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-700 shadow-2xs">
                <FileText className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 sm:h-4 sm:w-4 items-center justify-center rounded-full bg-emerald-600 text-[8px] sm:text-[9px] text-white">
                  <UserRound className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                </span>
              </div>

              <div className="mt-3">
                <Link
                  href="/features/sales-and-billing"
                  className="inline-flex items-center text-xs font-bold text-emerald-700 hover:text-emerald-800 transition-colors"
                >
                  View details <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.article>

          {/* Card 4 — Vendor Outstanding */}
          <motion.article
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.35, delay: 0.18 }}
            className="flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-4 xs:p-5 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-[#FFF2EC] text-[#E9500E]">
                  <IndianRupee className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                </span>
                <span className="flex h-6.5 w-7.5 sm:h-7 sm:w-8 items-center justify-center rounded-xl bg-[#FFF2EC] text-xs font-bold text-[#E9500E]">
                  04
                </span>
              </div>
              <h3 className="mt-4 sm:mt-5 text-[16px] sm:text-[17px] font-bold leading-snug tracking-tight text-[#0F1B33]">
                How much do we owe to vendors?
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Review vendor outstanding and payments.
              </p>
            </div>

            {/* Vendor Outstanding Answer Card */}
            <div className="mt-5 sm:mt-6 rounded-2xl border border-orange-100/70 bg-[#FFF8F5] p-3.5 sm:p-4 relative min-h-[120px] sm:min-h-[125px] flex flex-col justify-between">
              <div>
                <p className="text-[10.5px] sm:text-[11px] font-bold tracking-wider text-[#D9470A] uppercase pr-10">
                  VENDOR OUTSTANDING
                </p>
                <p className="mt-2 text-xl sm:text-2xl font-bold text-[#0F1B33]">
                  ₹15,42,000
                </p>
                <p className="mt-1 text-xs text-slate-500 font-medium">
                  8 Invoices
                </p>
              </div>

              {/* Invoice Orange Graphic Badge on Right */}
              <div className="absolute right-3.5 top-4 flex h-9 w-8 sm:h-10 sm:w-9 flex-col items-center justify-center rounded-lg bg-orange-100/80 text-[#E9500E] shadow-2xs">
                <FileText className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 sm:h-4 sm:w-4 items-center justify-center rounded-full bg-[#E9500E] text-[8px] sm:text-[9px] text-white">
                  <IndianRupee className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                </span>
              </div>

              <div className="mt-3">
                <Link
                  href="/features/customer-vendor-ledgers"
                  className="inline-flex items-center text-xs font-bold text-[#D9470A] hover:text-[#E9500E] transition-colors"
                >
                  View details <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.article>
        </div>

        {/* Connected Operating View Bottom Strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.25 }}
          className="mt-8 sm:mt-10 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
        >
          {/* Left: Shield Badge & Text */}
          <div className="flex items-center gap-3.5 sm:gap-4">
            <span className="flex h-10 w-10 sm:h-11 sm:w-11 flex-none items-center justify-center rounded-full bg-[#0F1B33] text-white shadow-2xs">
              <ShieldCheck className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
            </span>
            <div>
              <p className="text-sm sm:text-base font-bold text-[#0F1B33]">
                One connected operating view.
              </p>
              <p className="text-xs text-slate-500">
                Accurate data. Clear answers. Better decisions.
              </p>
            </div>
          </div>

          {/* Right: 3 Feature Items */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs font-semibold text-slate-700 border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">
            <div className="hidden lg:block h-8 w-px bg-slate-200 mr-2" />
            
            {/* Real-time insights */}
            <div className="flex items-center gap-2">
              <span className="flex h-5.5 w-5.5 sm:h-6 sm:w-6 items-center justify-center rounded-full border border-emerald-500 text-emerald-600 bg-emerald-50/50">
                <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </span>
              <span>Real-time insights</span>
            </div>

            {/* Accurate & reliable data */}
            <div className="flex items-center gap-2">
              <span className="flex h-5.5 w-5.5 sm:h-6 sm:w-6 items-center justify-center rounded-full border border-emerald-500 text-emerald-600 bg-emerald-50/50">
                <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5 stroke-[2.5]" />
              </span>
              <span>Accurate &amp; reliable data</span>
            </div>

            {/* Better decisions, every day */}
            <div className="flex items-center gap-2">
              <span className="flex h-5.5 w-5.5 sm:h-6 sm:w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-2xs">
                <BarChart3 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </span>
              <span>Better decisions, every day</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

