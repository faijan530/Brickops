import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  CheckCircle2,
  ClipboardList,
  Factory,
  FileText,
  HandCoins,
  PackageCheck,
  Ruler,
  Settings2,
  ShieldCheck,
  Users,
  WalletCards
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Configure your factory",
    description: "Set up the operating basics once so your team can record work against the right plant, material and brick-size context.",
    mobileDescription: "Set up the basics your team needs to record work in the right context.",
    accent: "orange",
    icon: Settings2,
    supportIcons: [Building2, Boxes, Ruler],
    supportLabels: ["Plant", "Materials", "Brick sizes"],
    items: ["Plants & brick sizes", "Materials & units", "Customers & vendors", "Users & responsibilities"],
    mobileItems: ["Plants, brick sizes & units", "Materials, customers & vendors", "Users & responsibilities"]
  },
  {
    number: "02",
    title: "Record daily operations",
    description: "Capture the transactions your factory already performs instead of reconstructing the day later from separate notes.",
    mobileDescription: "Record the daily transactions your factory already performs.",
    accent: "emerald",
    icon: ClipboardList,
    supportIcons: [Factory, WalletCards, HandCoins],
    supportLabels: ["Production", "Sales", "Payments"],
    items: ["Production & consumption", "Purchases & stock movement", "Sales, collections & payments", "Labour & expenses"],
    mobileItems: ["Production & stock movement", "Sales, collections & payments", "Labour & expenses"]
  },
  {
    number: "03",
    title: "Review and act",
    description: "Use the recorded operating picture to review stock, dues, activity and reports and decide what needs attention.",
    mobileDescription: "Review the recorded operating picture and decide what needs attention.",
    accent: "blue",
    icon: BarChart3,
    supportIcons: [PackageCheck, FileText, CheckCircle2],
    supportLabels: ["Stock", "Reports", "Follow-up"],
    items: ["Production & stock summaries", "Customer/vendor dues", "Operational follow-up", "Period & plant reports"],
    mobileItems: ["Production & stock", "Customer/vendor dues", "Reports & follow-up"]
  }
] as const;

const tone = {
  orange: {
    badge: "bg-[#E9500E] text-white shadow-[0_10px_24px_rgba(233,80,14,0.24)]",
    orb: "border-orange-300/25 bg-[radial-gradient(circle_at_35%_30%,rgba(251,146,60,0.22),rgba(233,80,14,0.08)_48%,rgba(255,255,255,0.02)_72%)] text-orange-300 shadow-[0_16px_42px_rgba(233,80,14,0.14)]",
    chip: "border-orange-300/20 bg-orange-300/[0.08] text-orange-200",
    line: "bg-orange-300/30",
    bullet: "bg-orange-400"
  },
  emerald: {
    badge: "bg-emerald-600 text-white shadow-[0_10px_24px_rgba(5,150,105,0.22)]",
    orb: "border-emerald-300/25 bg-[radial-gradient(circle_at_35%_30%,rgba(52,211,153,0.20),rgba(5,150,105,0.08)_48%,rgba(255,255,255,0.02)_72%)] text-emerald-300 shadow-[0_16px_42px_rgba(5,150,105,0.12)]",
    chip: "border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200",
    line: "bg-emerald-300/30",
    bullet: "bg-emerald-400"
  },
  blue: {
    badge: "bg-[#3157A3] text-white shadow-[0_10px_24px_rgba(49,87,163,0.24)]",
    orb: "border-blue-300/25 bg-[radial-gradient(circle_at_35%_30%,rgba(96,165,250,0.22),rgba(49,87,163,0.10)_48%,rgba(255,255,255,0.02)_72%)] text-blue-300 shadow-[0_16px_42px_rgba(49,87,163,0.14)]",
    chip: "border-blue-300/20 bg-blue-300/[0.08] text-blue-200",
    line: "bg-blue-300/30",
    bullet: "bg-blue-400"
  }
} as const;

const proofItems = [
  { title: "Setup once", text: "Plants, materials, units and brick sizes", icon: Settings2, tone: "orange" },
  { title: "Structured records", text: "Day-to-day operational entries", icon: ClipboardList, tone: "emerald" },
  { title: "Role-aware access", text: "Responsibilities stay focused", icon: ShieldCheck, tone: "orange" },
  { title: "Plant-level context", text: "Records stay tied to the right plant", icon: Building2, tone: "emerald" },
  { title: "Review & report", text: "Use recorded data to follow operations", icon: BarChart3, tone: "blue" }
] as const;

const proofTone = {
  orange: "bg-orange-50 text-[#E9500E] ring-orange-100",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  blue: "bg-blue-50 text-[#3157A3] ring-blue-100"
} as const;

const mobileProofTone = {
  orange: "border-orange-300/20 bg-orange-300/[0.08] text-orange-300",
  emerald: "border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-300",
  blue: "border-blue-300/20 bg-blue-300/[0.08] text-blue-300"
} as const;

export function PremiumHowItWorks() {
  return (
    <section id="how-it-works" className="relative overflow-hidden bg-[#FBFAF7] py-14 sm:py-16 lg:py-20">
      <div aria-hidden className="absolute inset-0 opacity-40 [background-image:radial-gradient(circle,rgba(15,27,51,0.05)_1px,transparent_1.2px)] [background-size:26px_26px]" />

      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-5xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">How it works</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[50px] lg:leading-[1.06]">
            Simple to start. Easy to run.
            <span className="block text-[#E9500E]">Built for the way brick plants work.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Configure the operating basics, record daily work, then review the connected result in three clear stages.
          </p>
        </header>

        <div className="relative mt-8 overflow-hidden rounded-[30px] border border-[#1E3355] bg-[#0D1930] p-4 text-white shadow-[0_26px_70px_rgba(13,25,48,0.18)] sm:p-5 lg:p-6">
          <div aria-hidden className="absolute inset-0 opacity-[0.35] [background-image:radial-gradient(circle_at_18%_12%,rgba(233,80,14,0.25),transparent_24%),radial-gradient(circle_at_52%_10%,rgba(5,150,105,0.18),transparent_25%),radial-gradient(circle_at_82%_12%,rgba(49,87,163,0.24),transparent_25%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] [background-size:auto,auto,auto,42px_42px,42px_42px]" />

          <div className="relative grid gap-6 sm:gap-7 lg:grid-cols-3 lg:gap-0">
            <div aria-hidden className="absolute left-[16.5%] right-[16.5%] top-6 hidden border-t border-dashed border-white/25 lg:block" />

            {steps.map((step, index) => {
              const MainIcon = step.icon;
              const stepTone = tone[step.accent];

              return (
                <article key={step.number} className={`relative min-w-0 px-1 sm:px-3 lg:px-6 ${index > 0 ? "lg:border-l lg:border-white/10" : ""}`}>
                  <div className="relative z-10 mx-auto flex w-fit flex-col items-center">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-full text-base font-bold sm:h-[52px] sm:w-[52px] lg:h-14 lg:w-14 lg:text-lg ${stepTone.badge}`}>
                      {step.number}
                    </span>
                  </div>

                  <div className="relative mx-auto mt-3 flex h-[104px] max-w-[260px] items-center justify-center sm:h-[112px] lg:h-[118px]">
                    <div aria-hidden className={`absolute h-20 w-20 rounded-full border sm:h-[88px] sm:w-[88px] lg:h-24 lg:w-24 ${stepTone.orb}`} />
                    <div className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-[19px] border border-white/10 bg-[#132440] shadow-[0_14px_34px_rgba(0,0,0,0.22)] sm:h-16 sm:w-16 lg:h-[70px] lg:w-[70px] ${stepTone.orb}`}>
                      <MainIcon className="h-7 w-7 stroke-[1.7] sm:h-8 sm:w-8 lg:h-9 lg:w-9" />
                    </div>

                    {step.supportIcons.map((Icon, iconIndex) => {
                      const positions = [
                        "left-3 top-2 sm:left-2 lg:left-3",
                        "right-3 top-2 sm:right-2 lg:right-3",
                        "bottom-0 left-1/2 -translate-x-1/2"
                      ];

                      return (
                        <div key={step.supportLabels[iconIndex]} className={`absolute z-20 flex items-center gap-1.5 rounded-lg border px-2 py-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.16)] backdrop-blur ${positions[iconIndex]} ${stepTone.chip}`}>
                          <Icon className="h-3.5 w-3.5 flex-none lg:h-4 lg:w-4" />
                          <span className="hidden text-[9px] font-semibold md:inline lg:text-[10px]">{step.supportLabels[iconIndex]}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-2">
                    <h3 className="text-xl font-bold tracking-tight sm:text-[21px]">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-300 sm:hidden">{step.mobileDescription}</p>
                    <p className="mt-2 hidden text-sm leading-6 text-slate-300 sm:block">{step.description}</p>
                    <div className={`my-3 h-px w-full ${stepTone.line}`} />

                    <ul className="space-y-2 sm:hidden">
                      {step.mobileItems.map((item) => (
                        <li key={item} className="flex items-center gap-2.5 text-sm text-slate-200">
                          <span className={`h-2 w-2 flex-none rounded-full ${stepTone.bullet}`} />
                          {item}
                        </li>
                      ))}
                    </ul>

                    <ul className="hidden space-y-2 sm:block">
                      {step.items.map((item) => (
                        <li key={item} className="flex items-center gap-2.5 text-sm text-slate-200">
                          <span className={`h-2 w-2 flex-none rounded-full ${stepTone.bullet}`} />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-2 sm:hidden">
            {proofItems.map(({ title, icon: Icon, tone: itemTone }, index) => (
              <div
                key={title}
                className={`flex min-h-[54px] items-center gap-2 rounded-xl border border-white/10 bg-white/[0.045] px-2.5 py-2.5 shadow-[0_10px_24px_rgba(0,0,0,0.12)] ${index === 4 ? "col-span-2 justify-center" : ""}`}
              >
                <span className={`flex h-8 w-8 flex-none items-center justify-center rounded-lg border ${mobileProofTone[itemTone]}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <p className="text-[12px] font-semibold leading-4 text-slate-100">{title}</p>
              </div>
            ))}
          </div>

          <div className="relative mt-6 hidden rounded-[22px] border border-white/10 bg-white px-3 py-3.5 text-[#0F1B33] shadow-[0_18px_42px_rgba(0,0,0,0.14)] sm:block sm:px-4">
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-5 lg:gap-0">
              {proofItems.map(({ title, text, icon: Icon, tone: itemTone }, index) => (
                <div key={title} className={`flex min-w-0 items-start gap-2.5 px-2 py-2 lg:px-3 ${index > 0 ? "lg:border-l lg:border-slate-200" : ""}`}>
                  <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ring-1 ${proofTone[itemTone]}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-5">{title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mt-5 flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-6 text-slate-300">Choose a paid plan, use its configured trial when available, and start with the same plant setup your team will continue using after activation.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link href="/pricing" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#E9500E] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(233,80,14,0.24)]">
                View Plans &amp; Trials <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
              <Link href="/book-demo" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] px-5 text-sm font-bold text-white hover:bg-white/[0.08]">
                Book Free Demo
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
