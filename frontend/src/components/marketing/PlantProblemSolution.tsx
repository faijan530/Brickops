"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  CircleDollarSign,
  Factory,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  MessageCircle,
  NotebookTabs,
  PackageCheck,
  ShieldCheck,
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
    <section className="relative overflow-hidden border-b border-slate-200 bg-white py-14 sm:py-18 lg:py-20">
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
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D9470A] sm:text-sm">
            WHY BRICKS PLANTS NEED BRICKOPS
          </p>
          <h2 className="mt-3 text-[32px] font-bold leading-[1.1] tracking-[-0.03em] text-[#0F1B33] sm:text-[42px] lg:text-[50px]">
            Your plant is working. <span className="block sm:inline lg:block">But the information is <span className="text-[#E9500E]">everywhere.</span></span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
            Production, stock, dues and expenses often sit across registers, Excel, WhatsApp and paper notes — making it difficult for the owner to know the actual position.
          </p>
        </motion.header>

        {/* Main Comparison Container */}
        <div className="relative mt-10 grid gap-6 lg:grid-cols-2 lg:items-stretch lg:gap-8">
          {/* Left Panel — Without BrickOps */}
          <motion.article
            initial={{ opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-orange-100/90 bg-[#FFF9F6] p-5 shadow-xs sm:p-6 lg:p-7"
          >
            <div>
              {/* Header Status Pill */}
              <div className="text-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-orange-100/80 px-4 py-1.5 text-xs font-bold text-[#D9470A] sm:text-sm">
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
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
                {scatteredSources.map(({ title, line1, line2, icon: Icon, iconTone }, idx) => (
                  <motion.div
                    key={title}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                    className="flex flex-col items-center justify-between rounded-2xl border border-slate-100 bg-white p-3.5 text-center shadow-2xs min-h-[145px]"
                  >
                    <span className={`flex h-11 w-11 items-center justify-center rounded-full ring-1 ${iconTone}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="my-auto pt-2">
                      <h3 className="text-[12px] font-bold tracking-wider text-[#0F1B33]">{title}</h3>
                      <p className="mt-1 text-[11px] leading-4 text-slate-500">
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
                <svg className="w-full h-10 overflow-visible" viewBox="0 0 400 40" fill="none" xmlns="http://www.w3.org/2000/svg">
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
              <div className="mx-auto max-w-[320px] rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-orange-100 text-[#E9500E]">
                    <UserRound className="h-5 w-5" />
                  </span>
                  <div className="text-left">
                    <p className="text-xs font-bold tracking-wider text-[#0F1B33]">PLANT OWNER</p>
                    <p className="text-xs text-slate-500">Trying to piece everything together</p>
                  </div>
                </div>
              </div>

              {/* Vertical Dotted Line Down */}
              <div className="relative my-3 flex flex-col items-center justify-center">
                <div className="h-6 w-px border-l-2 border-dashed border-orange-300" />
              </div>

              {/* Final Endpoint Question Box */}
              <div className="mx-auto flex max-w-[320px] items-center justify-center gap-2.5 rounded-2xl border border-orange-200/90 bg-[#FFF2EC] px-4 py-3 text-center shadow-2xs">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-orange-100 text-sm font-bold text-[#E9500E]">?</span>
                <span className="text-sm font-bold text-[#E9500E]">“Actual position kya hai?”</span>
              </div>
            </div>
          </motion.article>

          {/* Right Panel — With BrickOps */}
          <motion.article
            initial={{ opacity: 0, x: 12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-emerald-100/90 bg-[#FAFDFB] p-5 shadow-xs sm:p-6 lg:p-7"
          >
            <div className="flex flex-col h-full justify-between">
              {/* Header Status Pill */}
              <div className="text-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100/80 px-4 py-1.5 text-xs font-bold text-emerald-800 sm:text-sm">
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
              <div className="my-6 hidden lg:flex lg:items-start lg:justify-between px-1">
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
                        className="flex flex-col items-center text-center max-w-[95px] min-w-[65px]"
                      >
                        <span className={`flex h-11 w-11 xl:h-12 xl:w-12 flex-none items-center justify-center border border-emerald-100 bg-emerald-50 text-emerald-600 shadow-2xs ${isSquare ? "rounded-2xl" : "rounded-full"}`}>
                          <Icon className="h-4.5 w-4.5 xl:h-5 xl:w-5" />
                        </span>
                        <h3 className="mt-2.5 text-[10px] xl:text-[11px] font-bold tracking-wider text-[#0F1B33] uppercase text-center leading-tight">
                          {titleLine1}
                          {titleLine2 ? <br /> : null}
                          {titleLine2}
                        </h3>
                        <p className="mt-1 text-[9.5px] xl:text-[10px] leading-3.5 text-slate-500 text-center">
                          {subLine1}
                          <br />
                          {subLine2}
                        </p>
                      </motion.div>

                      {/* Connecting Line Segment between nodes */}
                      {!isLastStep ? (
                        <div className="flex-1 h-0.5 bg-emerald-300 mt-5.5 xl:mt-6 mx-0.5 xl:mx-1 min-w-[8px]" />
                      ) : (
                        /* Connecting Line & Arrow leading into Endpoint Card */
                        <div className="flex-1 flex items-center justify-center mt-5.5 xl:mt-6 mx-0.5 xl:mx-1 min-w-[18px]">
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
                  className="flex-none w-[125px] xl:w-[140px] flex flex-col items-center justify-center rounded-2xl border-2 border-emerald-200 bg-white p-2.5 xl:p-3.5 text-center shadow-xs min-h-[155px] xl:min-h-[165px] ml-1 -mt-9 xl:-mt-10"
                >
                  <span className="flex h-11 w-11 xl:h-12 xl:w-12 flex-none items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                    <BarChart3 className="h-5 w-5 xl:h-6 xl:w-6" />
                  </span>
                  <h3 className="mt-2.5 text-[10px] xl:text-[11px] font-bold tracking-wider text-[#0F1B33] uppercase leading-tight">
                    ONE OPERATING PICTURE
                  </h3>
                  <p className="mt-1 text-[9.5px] xl:text-[10px] font-medium leading-3.5 text-slate-600">
                    Connected records.
                    <br />
                    Clearer decisions.
                  </p>
                </motion.div>
              </div>

              {/* Mobile Vertical Flow (< lg breakpoint) */}
              <div className="my-6 flex lg:hidden flex-col gap-2 max-w-[320px] mx-auto w-full">
                {connectedSteps.map(({ titleLine1, titleLine2, subLine1, subLine2, icon: Icon, isSquare }, idx) => (
                  <div key={titleLine1} className="flex flex-col items-center">
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.3, delay: idx * 0.05 }}
                      className="w-full rounded-xl border border-slate-200/80 bg-white p-3 flex items-center gap-3 shadow-2xs"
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

                {/* Mobile Endpoint Card */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: 0.25 }}
                  className="w-full rounded-2xl border-2 border-emerald-300 bg-white p-4 text-center shadow-xs"
                >
                  <div className="flex items-center justify-center gap-3">
                    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-emerald-600 text-white">
                      <BarChart3 className="h-5 w-5" />
                    </span>
                    <div className="text-left">
                      <h3 className="text-xs font-bold text-[#0F1B33] uppercase tracking-wider">ONE OPERATING PICTURE</h3>
                      <p className="text-xs font-medium text-emerald-700">Connected records. Clearer decisions.</p>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Bottom Success Banner */}
              <div className="flex items-center justify-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5 text-center text-xs sm:text-sm font-semibold text-emerald-900 shadow-2xs">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <ShieldCheck className="h-4.5 w-4.5" />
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
          className="mx-auto mt-16 max-w-3xl text-center sm:mt-20 lg:mt-24"
        >
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D9470A] sm:text-sm">
            QUESTIONS OWNERS ASK EVERY DAY
          </p>
          <h2 className="mt-3 text-[30px] font-bold leading-[1.15] tracking-[-0.03em] text-[#0F1B33] sm:text-[38px] lg:text-[46px]">
            Get the answers <span className="block sm:inline lg:block">without checking <span className="text-[#E9500E]">different records.</span></span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            BrickOps brings your production, stock, sales and payments together so you can get the answers you need in one place.
          </p>
        </motion.header>

        {/* 4 Compact Question Cards Grid */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ownerQuestions.map((card, index) => {
            const Icon = card.icon;
            return (
              <motion.article
                key={card.number}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: index * 0.06 }}
                className="group relative flex flex-col justify-between overflow-hidden rounded-[22px] border border-slate-200/90 bg-white p-5 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:border-orange-200/90 hover:shadow-xs min-h-[300px]"
              >
                {/* Card Header: Icon + Number */}
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${
                        card.tone === "emerald"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                          : card.tone === "amber"
                          ? "bg-amber-50 text-amber-700 ring-amber-100"
                          : "bg-orange-50 text-[#E9500E] ring-orange-100"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold font-mono tracking-wider text-slate-500">
                      {card.number}
                    </span>
                  </div>

                  {/* Question Title */}
                  <h3 className="mt-4 text-base font-bold leading-snug tracking-tight text-[#0F1B33] sm:text-[17px]">
                    {card.question}
                  </h3>

                  {/* Description */}
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {card.description}
                  </p>
                </div>

                {/* Answer Zone */}
                <div className="mt-5 rounded-xl border border-slate-100 bg-[#FAF9F6] p-3.5">
                  <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    {card.answerLabel}
                  </p>

                  {/* Card 1: Production Answer */}
                  {card.previewType === "chart" && (
                    <div className="mt-2 flex items-end justify-between">
                      <div>
                        <span className="text-xl font-extrabold text-[#0F1B33]">
                          {card.answerValue}
                        </span>{" "}
                        <span className="text-xs font-medium text-slate-500">
                          {card.answerUnit}
                        </span>
                      </div>
                      {/* Smooth Sparkline curve */}
                      <svg className="h-7 w-20 overflow-visible" viewBox="0 0 80 28" fill="none">
                        <path
                          d="M2 24 C 20 20, 30 22, 45 12 C 60 2, 70 8, 78 4"
                          stroke="#E9500E"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                        <circle cx="78" cy="4" r="3" fill="#E9500E" />
                      </svg>
                    </div>
                  )}

                  {/* Card 2: Finished Stock Answer */}
                  {card.previewType === "stock" && (
                    <div className="mt-2">
                      <div className="flex items-baseline gap-1">
                        <span className="text-xl font-extrabold text-[#0F1B33]">
                          {card.answerValue}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {card.answerUnit}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-200/80 overflow-hidden">
                          <div className="h-full w-[80%] rounded-full bg-amber-500" />
                        </div>
                        <span className="text-[10px] font-bold text-amber-700 whitespace-nowrap">
                          {card.capacityText}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Card 3: Customer Outstanding Answer */}
                  {card.previewType === "receivables" && (
                    <div className="mt-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xl font-extrabold text-[#0F1B33]">
                          {card.answerValue}
                        </span>
                        <span className="rounded-md bg-emerald-100/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          {card.invoiceCount}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between border-t border-slate-200/60 pt-2">
                        <span className="text-[11px] font-medium text-slate-500">Recorded dues</span>
                        <Link
                          href={card.detailsLink}
                          className="inline-flex items-center text-[11px] font-bold text-emerald-700 hover:text-emerald-800 transition-colors"
                        >
                          View details <ArrowRight className="ml-1 h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Card 4: Vendor Outstanding Answer */}
                  {card.previewType === "payables" && (
                    <div className="mt-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xl font-extrabold text-[#0F1B33]">
                          {card.answerValue}
                        </span>
                        <span className="rounded-md bg-orange-100/70 px-1.5 py-0.5 text-[10px] font-bold text-orange-800">
                          {card.invoiceCount}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between border-t border-slate-200/60 pt-2">
                        <span className="text-[11px] font-medium text-slate-500">Recorded payables</span>
                        <Link
                          href={card.detailsLink}
                          className="inline-flex items-center text-[11px] font-bold text-[#D9470A] hover:text-[#E9500E] transition-colors"
                        >
                          View details <ArrowRight className="ml-1 h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Connected Operating View Bottom Strip */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="mt-10 rounded-2xl border border-emerald-100/90 bg-[#F4FBF7] p-4 sm:p-5 shadow-2xs flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
        >
          {/* Left Main Message */}
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-emerald-600 text-white shadow-2xs">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#0F1B33]">
                One connected operating view.
              </p>
              <p className="text-xs text-slate-600">
                Accurate data. Clear answers. Better decisions.
              </p>
            </div>
          </div>

          {/* Right Supporting Benefits */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-700 border-t border-emerald-200/60 pt-3 md:border-t-0 md:pt-0">
            <div className="flex items-center gap-1.5">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check className="h-3 w-3 stroke-[2.5]" />
              </span>
              <span>Real-time insights</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check className="h-3 w-3 stroke-[2.5]" />
              </span>
              <span>Accurate &amp; reliable data</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Check className="h-3 w-3 stroke-[2.5]" />
              </span>
              <span>Better decisions, every day</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
