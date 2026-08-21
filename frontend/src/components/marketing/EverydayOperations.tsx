"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  ChevronDown,
  Factory,
  HandCoins,
  Landmark,
  Link2,
  PackageCheck,
  Users,
  WalletCards
} from "lucide-react";

const operatingFlow = [
  { title: "Production", detail: "Record daily output", icon: Factory, tone: "orange" },
  { title: "Materials", detail: "Purchase & consume", icon: Boxes, tone: "emerald" },
  { title: "Stock", detail: "Track finished stock", icon: PackageCheck, tone: "emerald" },
  { title: "Sales", detail: "Invoices & collections", icon: WalletCards, tone: "orange" },
  { title: "Payments", detail: "Receipts & payables", icon: HandCoins, tone: "emerald" },
  { title: "Reports", detail: "Review recorded operations", icon: BarChart3, tone: "navy" }
] as const;

const moduleCards = [
  {
    title: "Production Management",
    summary: "Track production and monitor plant performance.",
    href: "/features/production-management",
    icon: Factory,
    accent: "orange",
    items: [
      "Daily production entry",
      "Recipe consumption",
      "Labour & damage tracking"
    ]
  },
  {
    title: "Raw Materials & Inventory",
    summary: "Keep track of materials, stock and consumption.",
    href: "/features/inventory-management",
    icon: Boxes,
    accent: "emerald",
    items: [
      "Material purchases",
      "Plant-level stock balance",
      "Material movement history",
      "Stock adjustments"
    ]
  },
  {
    title: "Sales & Collections",
    summary: "Manage invoices, collections and customer dues.",
    href: "/features/sales-and-billing",
    icon: WalletCards,
    accent: "orange",
    items: [
      "Invoices & collections",
      "GST & non-GST invoices",
      "Partial & full payments",
      "Customer outstanding"
    ]
  },
  {
    title: "Customer & Vendor Accounts",
    summary: "Maintain relationships and account balances.",
    href: "/features/customer-vendor-ledgers",
    icon: Landmark,
    accent: "emerald",
    items: [
      "Opening balances",
      "Advances & settlement",
      "Payment history",
      "Account statements"
    ]
  },
  {
    title: "Labour Management",
    summary: "Track workforce and labour activity.",
    href: "/features/labour-management",
    icon: Users,
    accent: "navy",
    items: [
      "Day-wise & custom work",
      "Labour categories",
      "Payments & reversals"
    ]
  },
  {
    title: "Expenses & Cashier",
    summary: "Manage operational expenses and cash flow.",
    href: "/features/expense-management",
    icon: HandCoins,
    accent: "orange",
    items: [
      "Expense categories",
      "Cashier-linked payments",
      "Expense history"
    ]
  },
  {
    title: "Reports & Dashboard",
    summary: "Get clear insights with real-time reports.",
    href: "/features/reports-dashboard",
    icon: BarChart3,
    accent: "navy",
    items: [
      "Production & stock summaries",
      "Customer / vendor dues",
      "Period & plant views"
    ]
  },
  {
    title: "More Connected",
    summary: "All your data, one platform. No more scattered records.",
    href: "#features",
    icon: Link2,
    accent: "emerald",
    items: [
      "Less manual joining",
      "Traceable records",
      "Clearer dues & reporting"
    ]
  }
] as const;

const flowTone = {
  orange: "bg-orange-50 text-[#E9500E] border-orange-200/80",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  navy: "bg-slate-100 text-[#0F1B33] border-slate-200"
} as const;

const cardIconTone = {
  orange: "bg-orange-50 text-[#E9500E] border-orange-200/70",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
  navy: "bg-slate-100 text-[#0F1B33] border-slate-200"
} as const;

export function EverydayOperations() {
  const [showAllMobile, setShowAllMobile] = useState(false);

  return (
    <section id="features" className="relative overflow-hidden border-b border-slate-200 bg-[#FBFAF7] py-16 sm:py-20 lg:py-24">
      {/* Background Subtle Gradient & Grid Pattern */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-40 [background-image:radial-gradient(circle,rgba(15,27,51,0.05)_1px,transparent_1.2px)] [background-size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent_30%,transparent_72%,black)]"
      />
      <div aria-hidden className="absolute -left-24 top-24 h-64 w-64 rounded-full bg-orange-100/40 blur-3xl" />
      <div aria-hidden className="absolute -right-20 top-40 h-72 w-72 rounded-full bg-emerald-100/30 blur-3xl" />

      <div className="relative mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4 }}
          className="mx-auto max-w-4xl text-center"
        >
          <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">
            Everyday operations, connected
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl lg:text-[48px] lg:leading-[1.1]">
            Everything your Bricks plant needs.
            <span className="block mt-1 sm:mt-1.5">
              Connected from <span className="text-[#E9500E]">production to payments.</span>
            </span>
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg sm:leading-8">
            Production, materials, stock, sales, dues, labour and expenses stay connected as your plant records its day-to-day work.
          </p>
        </motion.header>

        {/* Connected Operating Flow (Workflow) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="mt-8 sm:mt-10"
        >
          {/* Desktop/Tablet Horizontal Operating Flow */}
          <div className="hidden sm:block rounded-2xl border border-slate-200/90 bg-white/90 p-4 sm:p-5 lg:p-6 shadow-xs backdrop-blur">
            <div className="grid grid-cols-6 gap-2 lg:gap-3 items-center">
              {operatingFlow.map(({ title, detail, icon: Icon, tone }, index) => (
                <div key={title} className="flex items-center min-w-0">
                  <div className="flex items-center gap-2 lg:gap-3 min-w-0">
                    <span className={`flex h-9 w-9 lg:h-11 lg:w-11 shrink-0 items-center justify-center rounded-xl border ${flowTone[tone]}`}>
                      <Icon className="h-4.5 w-4.5 lg:h-5 lg:w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs lg:text-sm font-bold text-[#0F1B33] leading-snug">{title}</p>
                      <p className="hidden md:block text-[11px] lg:text-xs text-slate-500 leading-tight truncate">{detail}</p>
                    </div>
                  </div>
                  {index < operatingFlow.length - 1 && (
                    <ArrowRight className="hidden xl:block h-3.5 w-3.5 text-slate-300 ml-auto shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Mobile Vertical Operating Flow Timeline */}
          <div className="sm:hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
            <div className="relative space-y-4 before:absolute before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-slate-200">
              {operatingFlow.map(({ title, detail, icon: Icon, tone }) => (
                <div key={title} className="relative flex items-center gap-3.5 pl-0.5">
                  <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-white ${flowTone[tone]}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F1B33]">{title}</p>
                    <p className="text-xs text-slate-500">{detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* 8 Feature Module Cards (4x2 Grid) */}
        <div className="mt-8 sm:mt-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
            {moduleCards.map(({ title, summary, href, icon: Icon, accent, items }, index) => {
              const iconClass = cardIconTone[accent];
              const isHiddenOnMobile = !showAllMobile && index >= 4;

              return (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: index * 0.04 }}
                  className={isHiddenOnMobile ? "hidden sm:block" : "block"}
                >
                  <Link
                    href={href}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-200/90 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconClass}`}>
                            <Icon className="h-5 w-5" />
                          </span>
                          <h3 className="text-base font-bold tracking-tight text-[#0F1B33] group-hover:text-[#E9500E] transition-colors leading-snug line-clamp-2">
                            {title}
                          </h3>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#E9500E] group-hover:translate-x-0.5 transition-all" />
                      </div>

                      <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-500">
                        {summary}
                      </p>

                      <div className="my-3.5 h-px w-full bg-slate-100" />

                      <ul className="space-y-2">
                        {items.map((item) => (
                          <li key={item} className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-700">
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
                            </span>
                            <span className="truncate">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>

          {/* Mobile Show More / Show Less Toggle */}
          <div className="mt-6 flex justify-center sm:hidden">
            <button
              type="button"
              onClick={() => setShowAllMobile(!showAllMobile)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-[#0F1B33] shadow-xs hover:bg-slate-50 transition-colors"
            >
              <span>{showAllMobile ? "Show less capabilities" : "Show all 8 capabilities"}</span>
              <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${showAllMobile ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}