import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Check,
  Factory,
  HandCoins,
  Landmark,
  PackageCheck,
  Users,
  WalletCards
} from "lucide-react";

const operatingFlow = [
  { title: "Production", detail: "Record daily output", icon: Factory, tone: "orange" },
  { title: "Materials", detail: "Purchase & consume", icon: Boxes, tone: "orange" },
  { title: "Stock", detail: "Track finished stock", icon: PackageCheck, tone: "emerald" },
  { title: "Sales", detail: "Invoices & collections", icon: WalletCards, tone: "orange" },
  { title: "Payments", detail: "Receipts & payables", icon: HandCoins, tone: "emerald" },
  { title: "Reports", detail: "Review recorded operations", icon: BarChart3, tone: "navy" }
] as const;

const primaryCapabilities = [
  {
    number: "01",
    title: "Production Management",
    summary: "Record and review what your plant produced.",
    href: "/features/production-management",
    icon: Factory,
    accent: "orange",
    mobileItems: [
      "Daily production entry",
      "Brick-size-wise output",
      "Material consumption & damage"
    ],
    items: [
      "Daily production entry",
      "Brick-size-wise quantity",
      "Recipe-based material consumption",
      "Labour capture",
      "Damage tracking"
    ]
  },
  {
    number: "02",
    title: "Raw Materials & Inventory",
    summary: "Know what came in, what was consumed and what remains.",
    href: "/features/inventory-management",
    icon: Boxes,
    accent: "emerald",
    mobileItems: [
      "Purchases & stock balance",
      "Production consumption",
      "Movement history & adjustments"
    ],
    items: [
      "Material purchases",
      "Plant-level stock balance",
      "Material movement history",
      "Production consumption",
      "Stock adjustments with reason"
    ]
  },
  {
    number: "03",
    title: "Sales & Collections",
    summary: "Keep sales, invoices, collections and customer dues connected.",
    href: "/features/sales-and-billing",
    icon: WalletCards,
    accent: "navy",
    mobileItems: [
      "Sales & invoices",
      "Collections & payments",
      "Customer outstanding"
    ],
    items: [
      "Brick-size-wise sales",
      "GST and non-GST invoices",
      "Partial and full payments",
      "Customer outstanding",
      "Sales history"
    ]
  }
] as const;

const supportingCapabilities = [
  {
    title: "Customer & Vendor Accounts",
    summary: "Connected account histories for what customers owe and what you owe vendors.",
    href: "/features/customer-vendor-ledgers",
    icon: Landmark,
    accent: "navy",
    items: ["Opening balances", "Advances & settlement", "Payment history"]
  },
  {
    title: "Labour Management",
    summary: "Dedicated labour work and payment records without mixing them into expenses.",
    href: "/features/labour-management",
    icon: Users,
    accent: "emerald",
    items: ["Day-wise & custom work", "Labour categories", "Payments & reversals"]
  },
  {
    title: "Expenses & Cashier",
    summary: "Structured operational expenses with payment method and cashier context.",
    href: "/features/expense-management",
    icon: HandCoins,
    accent: "orange",
    items: ["Expense categories", "Cashier-linked payments", "Expense history"]
  },
  {
    title: "Reports & Dashboard",
    summary: "Review the recorded operating picture by period, plant and responsibility.",
    href: "/features/reports-dashboard",
    icon: BarChart3,
    accent: "navy",
    items: ["Production & stock summaries", "Customer/vendor dues", "Period & plant views"]
  }
] as const;

const flowTone = {
  orange: "bg-orange-50 text-[#E9500E] ring-orange-100",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  navy: "bg-slate-100 text-[#0F1B33] ring-slate-200"
} as const;

const primaryTone = {
  orange: {
    shell: "border-orange-200 bg-[linear-gradient(145deg,#fffdfa_0%,#fff7ed_58%,#ffffff_100%)]",
    number: "bg-[#E9500E] text-white shadow-[0_10px_24px_rgba(233,80,14,0.22)]",
    line: "bg-orange-200",
    bullet: "bg-[#E9500E]",
    watermark: "text-orange-100/80",
    link: "text-[#D9470A]"
  },
  emerald: {
    shell: "border-emerald-200 bg-[linear-gradient(145deg,#fbfffd_0%,#f1fbf5_58%,#ffffff_100%)]",
    number: "bg-emerald-700 text-white shadow-[0_10px_24px_rgba(4,120,87,0.20)]",
    line: "bg-emerald-200",
    bullet: "bg-emerald-700",
    watermark: "text-emerald-100/90",
    link: "text-emerald-800"
  },
  navy: {
    shell: "border-blue-200 bg-[linear-gradient(145deg,#fcfdff_0%,#f3f6fb_60%,#ffffff_100%)]",
    number: "bg-[#3157A3] text-white shadow-[0_10px_24px_rgba(49,87,163,0.18)]",
    line: "bg-blue-200",
    bullet: "bg-[#3157A3]",
    watermark: "text-blue-100/80",
    link: "text-[#3157A3]"
  }
} as const;

const supportTone = {
  orange: "bg-orange-50 text-[#E9500E] ring-orange-100",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  navy: "bg-slate-100 text-[#0F1B33] ring-slate-200"
} as const;

export function EverydayOperations() {
  return (
    <section id="features" className="relative overflow-hidden border-b border-slate-200 bg-[#FBFAF7] py-16 sm:py-20 lg:py-24">
      <div
        aria-hidden
        className="absolute inset-0 opacity-50 [background-image:radial-gradient(circle,rgba(15,27,51,0.055)_1px,transparent_1.2px)] [background-size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent_30%,transparent_72%,black)]"
      />
      <div aria-hidden className="absolute -left-24 top-24 h-64 w-64 rounded-full bg-orange-100/50 blur-3xl" />
      <div aria-hidden className="absolute -right-20 top-40 h-72 w-72 rounded-full bg-emerald-100/40 blur-3xl" />

      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-5xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Everyday operations, connected</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[52px] lg:leading-[1.06]">
            Everything your fly-ash brick plant needs.
            <span className="block">Connected from <span className="text-[#E9500E]">production to payments.</span></span>
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Production, materials, stock, sales, dues, labour and expenses stay connected as your plant records its day-to-day work.
          </p>
        </header>

        <div className="mt-9 rounded-[28px] border border-slate-200/90 bg-white/90 p-4 shadow-[0_18px_50px_rgba(15,27,51,0.06)] backdrop-blur sm:p-5 lg:p-6">
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-0">
            {operatingFlow.map(({ title, detail, icon: Icon, tone }, index) => (
              <div key={title} className="relative flex min-w-0 items-center gap-3 px-1 sm:px-2 lg:px-4">
                <span className={`flex h-11 w-11 flex-none items-center justify-center rounded-full ring-1 sm:h-12 sm:w-12 ${flowTone[tone]}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F1B33]">{title}</p>
                  <p className="mt-0.5 hidden text-xs leading-5 text-slate-500 sm:block">{detail}</p>
                </div>
                {index < operatingFlow.length - 1 ? (
                  <ArrowRight aria-hidden className="absolute -right-2 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-slate-400 lg:block" />
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:gap-5 lg:grid-cols-3">
          {primaryCapabilities.map(({ number, title, summary, href, icon: Icon, accent, mobileItems, items }) => {
            const tone = primaryTone[accent];
            return (
              <article key={title} className={`group relative overflow-hidden rounded-[26px] border p-4 shadow-[0_22px_60px_rgba(15,27,51,0.055)] transition hover:-translate-y-0.5 hover:shadow-[0_28px_70px_rgba(15,27,51,0.09)] sm:rounded-[30px] sm:p-6 lg:p-7 ${tone.shell}`}>
                <div aria-hidden className={`absolute -bottom-8 -right-5 opacity-60 sm:-bottom-12 sm:-right-8 sm:opacity-70 ${tone.watermark}`}>
                  <Icon className="h-32 w-32 stroke-[1] sm:h-44 sm:w-44" />
                </div>

                <div className="relative flex items-start gap-3 sm:gap-4">
                  <span className={`flex h-9 min-w-9 items-center justify-center rounded-xl text-xs font-bold sm:h-10 sm:min-w-10 sm:text-sm ${tone.number}`}>{number}</span>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold tracking-tight text-[#0F1B33] sm:text-[22px]">{title}</h3>
                    <p className="mt-1 text-sm leading-5 text-slate-600 sm:mt-1.5 sm:leading-6">{summary}</p>
                  </div>
                </div>

                <div className={`relative my-4 h-px w-full sm:my-5 ${tone.line}`} />

                <ul className="relative space-y-2 sm:hidden">
                  {mobileItems.map((item) => (
                    <li key={item} className="flex items-center gap-2.5 text-sm font-medium leading-5 text-slate-700">
                      <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-full ${tone.bullet}`}>
                        <Check className="h-3 w-3 text-white" />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>

                <ul className="relative hidden space-y-3 sm:block">
                  {items.map((item) => (
                    <li key={item} className="flex items-center gap-3 text-sm font-medium text-slate-700">
                      <span className={`flex h-5 w-5 flex-none items-center justify-center rounded-full ${tone.bullet}`}>
                        <Check className="h-3 w-3 text-white" />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>

                <Link href={href} className={`relative mt-5 inline-flex min-h-9 items-center text-sm font-bold sm:mt-6 sm:min-h-10 ${tone.link}`}>
                  Explore workflow <ArrowRight className="ml-2 h-4 w-4 transition group-hover:translate-x-1" />
                </Link>
              </article>
            );
          })}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {supportingCapabilities.map(({ title, summary, href, icon: Icon, accent, items }) => (
            <Link
              key={title}
              href={href}
              className="group flex min-h-full flex-col rounded-[24px] border border-slate-200 bg-white/95 p-4 shadow-[0_14px_38px_rgba(15,27,51,0.045)] transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_20px_48px_rgba(15,27,51,0.08)] sm:p-5"
            >
              <div className="flex items-start gap-3">
                <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ring-1 ${supportTone[accent]}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold leading-5 text-[#0F1B33] sm:text-base">{title}</h3>
                  <p className="mt-1 hidden text-xs leading-5 text-slate-500 sm:block">{summary}</p>
                </div>
              </div>

              <ul className="mt-4 hidden space-y-2 sm:block">
                {items.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E9500E]" />
                    {item}
                  </li>
                ))}
              </ul>

              <span className="mt-4 inline-flex items-center text-xs font-bold text-[#D9470A] sm:mt-auto sm:pt-5">
                Explore <ArrowRight className="ml-1 h-3.5 w-3.5 transition group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-6 overflow-hidden rounded-[28px] bg-[#0D1930] px-5 py-5 text-white shadow-[0_24px_65px_rgba(13,25,48,0.18)] sm:px-6 lg:px-8">
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1.85fr] lg:items-center">
            <div className="flex items-center gap-4">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
                <Check className="h-5 w-5" />
              </span>
              <div>
                <p className="text-lg font-bold">One factory. One connected operating picture.</p>
                <p className="mt-1 text-sm text-slate-300">Recorded operations stay connected instead of being manually joined later.</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {["Less manual joining", "Traceable records", "Clearer dues", "Structured reporting"].map((item) => (
                <div key={item} className="flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.045] px-3 text-center text-xs font-semibold text-slate-200">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
