import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  Check,
  ClipboardList,
  Factory,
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
    accent: "orange",
    items: ["Plants & brick sizes", "Materials & units", "Customers & vendors", "Users & responsibilities"]
  },
  {
    number: "02",
    title: "Record daily operations",
    description: "Capture the transactions your factory already performs instead of reconstructing the day later from separate notes.",
    accent: "emerald",
    items: ["Production & consumption", "Purchases & stock movement", "Sales, collections & payments", "Labour & expenses"]
  },
  {
    number: "03",
    title: "Review and act",
    description: "Use the recorded operating picture to review stock, dues, activity and reports and decide what needs attention.",
    accent: "blue",
    items: ["Production & stock summaries", "Customer/vendor dues", "Operational follow-up", "Period & plant reports"]
  }
] as const;

const tone = {
  orange: {
    badge: "bg-[#E9500E] text-white shadow-[0_12px_30px_rgba(233,80,14,0.28)]",
    icon: "bg-orange-400/10 text-orange-300 ring-orange-300/20",
    line: "bg-orange-300/30",
    bullet: "bg-orange-400",
    link: "text-orange-300"
  },
  emerald: {
    badge: "bg-emerald-600 text-white shadow-[0_12px_30px_rgba(5,150,105,0.24)]",
    icon: "bg-emerald-400/10 text-emerald-300 ring-emerald-300/20",
    line: "bg-emerald-300/30",
    bullet: "bg-emerald-400",
    link: "text-emerald-300"
  },
  blue: {
    badge: "bg-[#3157A3] text-white shadow-[0_12px_30px_rgba(49,87,163,0.28)]",
    icon: "bg-blue-400/10 text-blue-300 ring-blue-300/20",
    line: "bg-blue-300/30",
    bullet: "bg-blue-400",
    link: "text-blue-300"
  }
} as const;

function SetupVisual() {
  return (
    <div className="relative mx-auto h-[150px] w-full max-w-[300px] sm:h-[175px]">
      <div className="absolute inset-x-4 bottom-1 top-4 rounded-[18px] border border-white/15 bg-white/[0.07] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.24)] backdrop-blur">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <div className="flex items-center gap-2 text-[10px] font-bold text-white"><Settings2 className="h-3.5 w-3.5 text-orange-300" /> Factory setup</div>
          <span className="h-2 w-2 rounded-full bg-orange-300" />
        </div>
        <div className="mt-3 grid gap-2">
          {[
            [Building2, "Plant"],
            [Boxes, "Materials"],
            [Ruler, "Brick sizes"],
            [Users, "Users"]
          ].map(([Icon, label]) => {
            const Component = Icon as typeof Building2;
            return (
              <div key={label as string} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.045] px-2.5 py-1.5">
                <Component className="h-3.5 w-3.5 text-orange-300" />
                <span className="text-[9px] font-semibold text-slate-200">{label as string}</span>
                <span className="ml-auto h-1.5 w-16 rounded-full bg-white/10" />
              </div>
            );
          })}
        </div>
      </div>
      <div className="absolute bottom-0 right-0 flex h-12 w-12 items-center justify-center rounded-2xl border border-orange-300/20 bg-[#182A47] text-orange-300 shadow-[0_14px_35px_rgba(0,0,0,0.25)]">
        <Settings2 className="h-6 w-6" />
      </div>
    </div>
  );
}

function DailyOperationsVisual() {
  const rows = [
    [Factory, "Production", "orange"],
    [Boxes, "Materials", "emerald"],
    [PackageCheck, "Stock", "blue"],
    [WalletCards, "Sales", "orange"],
    [Users, "Labour", "emerald"],
    [HandCoins, "Expenses", "blue"]
  ] as const;

  return (
    <div className="relative mx-auto flex h-[150px] w-full max-w-[300px] items-end justify-center gap-3 sm:h-[175px]">
      <div className="relative h-[158px] w-[112px] overflow-hidden rounded-[23px] border border-white/15 bg-[#F8FAFC] p-2 shadow-[0_22px_50px_rgba(0,0,0,0.28)] sm:h-[172px] sm:w-[122px]">
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-[#0D1930]/20" />
        <div className="rounded-lg bg-[#0D1930] px-2 py-1.5 text-[8px] font-bold text-white">Daily operations</div>
        <div className="mt-2 space-y-1">
          {rows.map(([Icon, label], index) => (
            <div key={label} className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-1.5 py-1">
              <span className={`flex h-4 w-4 items-center justify-center rounded ${index % 2 === 0 ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-[#E9500E]"}`}><Icon className="h-2.5 w-2.5" /></span>
              <span className="text-[7px] font-semibold text-slate-700">{label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-2 hidden w-[112px] rounded-[18px] border border-emerald-300/20 bg-emerald-300/10 p-3 backdrop-blur sm:block">
        <div className="flex items-center gap-2 text-[9px] font-bold text-emerald-200"><ClipboardList className="h-4 w-4" /> Recorded today</div>
        <div className="mt-3 space-y-2">
          {["Production", "Stock", "Collections", "Expenses"].map((item) => (
            <div key={item} className="flex items-center gap-2 text-[8px] text-slate-300"><Check className="h-3 w-3 text-emerald-300" />{item}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ReviewVisual() {
  return (
    <div className="relative mx-auto h-[150px] w-full max-w-[300px] sm:h-[175px]">
      <div className="absolute inset-x-2 bottom-1 top-4 rounded-[18px] border border-white/15 bg-[#F8FAFC] p-3 shadow-[0_22px_50px_rgba(0,0,0,0.28)]">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <span className="text-[9px] font-bold text-[#0F1B33]">Operating review</span>
          <BarChart3 className="h-4 w-4 text-[#3157A3]" />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["Production", "Stock", "Dues"].map((item, index) => (
            <div key={item} className="rounded-lg border border-slate-200 bg-white p-2">
              <p className="text-[6px] text-slate-500">{item}</p>
              <div className={`mt-1 h-2 rounded ${index === 0 ? "bg-orange-100" : index === 1 ? "bg-emerald-100" : "bg-blue-100"}`} />
              <div className="mt-1 h-1.5 w-2/3 rounded bg-slate-100" />
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[1.2fr_0.8fr] gap-2">
          <div className="rounded-lg border border-slate-200 bg-white p-2">
            <div className="flex h-12 items-end gap-1">
              {[35, 52, 42, 68, 57, 78].map((height, index) => <span key={index} className="flex-1 rounded-t bg-[#3157A3]/80" style={{ height: `${height}%` }} />)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-2">
            <div className="mx-auto mt-1 h-9 w-9 rounded-full border-[7px] border-emerald-200 border-r-orange-200 border-t-[#3157A3]/70" />
          </div>
        </div>
      </div>
    </div>
  );
}

const proofItems = [
  { title: "Setup once", text: "Plants, materials, units and brick sizes", icon: Settings2, tone: "orange" },
  { title: "Structured records", text: "Day-to-day operational entries", icon: ClipboardList, tone: "emerald" },
  { title: "Role-aware access", text: "Responsibilities stay focused", icon: ShieldCheck, tone: "orange" },
  { title: "Plant-level context", text: "Records stay tied to the right plant", icon: Building2, tone: "emerald" },
  { title: "Review & report", text: "Use recorded data to follow operations", icon: BarChart3, tone: "blue" }
] as const;

export function PremiumHowItWorks() {
  const visuals = [SetupVisual, DailyOperationsVisual, ReviewVisual] as const;

  return (
    <section id="how-it-works" className="relative overflow-hidden bg-[#FBFAF7] py-16 sm:py-20 lg:py-24">
      <div aria-hidden className="absolute inset-0 opacity-40 [background-image:radial-gradient(circle,rgba(15,27,51,0.05)_1px,transparent_1.2px)] [background-size:26px_26px]" />
      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-5xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">How it works</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[52px] lg:leading-[1.06]">
            Simple to start. Easy to run.
            <span className="block text-[#E9500E]">Built for the way brick plants work.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Configure the operating basics, record daily work, then review the connected result in three clear stages.
          </p>
        </header>

        <div className="relative mt-10 overflow-hidden rounded-[32px] border border-[#1E3355] bg-[#0D1930] p-4 text-white shadow-[0_30px_80px_rgba(13,25,48,0.20)] sm:p-6 lg:p-8">
          <div aria-hidden className="absolute inset-0 opacity-35 [background-image:radial-gradient(circle_at_20%_10%,rgba(233,80,14,0.26),transparent_25%),radial-gradient(circle_at_75%_15%,rgba(49,87,163,0.24),transparent_28%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] [background-size:auto,auto,42px_42px,42px_42px]" />

          <div className="relative grid gap-5 lg:grid-cols-3 lg:gap-0">
            <div aria-hidden className="absolute left-[16.5%] right-[16.5%] top-7 hidden border-t border-dashed border-white/25 lg:block" />

            {steps.map((step, index) => {
              const Visual = visuals[index];
              const stepTone = tone[step.accent];
              return (
                <article key={step.number} className={`relative min-w-0 px-1 sm:px-3 lg:px-7 ${index > 0 ? "lg:border-l lg:border-white/10" : ""}`}>
                  <div className="relative z-10 mx-auto flex w-fit flex-col items-center">
                    <span className={`flex h-14 w-14 items-center justify-center rounded-full text-lg font-bold sm:h-16 sm:w-16 sm:text-xl ${stepTone.badge}`}>{step.number}</span>
                  </div>

                  <div className="mt-3">
                    <Visual />
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-xl ring-1 ${stepTone.icon}`}>
                        {index === 0 ? <Factory className="h-5 w-5" /> : index === 1 ? <ClipboardList className="h-5 w-5" /> : <BarChart3 className="h-5 w-5" />}
                      </span>
                      <h3 className="text-xl font-bold tracking-tight sm:text-[22px]">{step.title}</h3>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-300">{step.description}</p>
                    <div className={`my-4 h-px w-full ${stepTone.line}`} />
                    <ul className="space-y-2.5">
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

          <div className="relative mt-8 rounded-[24px] border border-white/10 bg-white px-3 py-4 text-[#0F1B33] shadow-[0_20px_50px_rgba(0,0,0,0.16)] sm:px-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-0">
              {proofItems.map(({ title, text, icon: Icon, tone: proofTone }, index) => (
                <div key={title} className={`flex min-w-0 items-start gap-3 px-2 py-2 lg:px-4 ${index > 0 ? "lg:border-l lg:border-slate-200" : ""}`}>
                  <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ring-1 ${proofTone === "emerald" ? "bg-emerald-50 text-emerald-700 ring-emerald-100" : proofTone === "blue" ? "bg-blue-50 text-[#3157A3] ring-blue-100" : "bg-orange-50 text-[#E9500E] ring-orange-100"}`}><Icon className="h-4.5 w-4.5" /></span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-5">{title}</p>
                    <p className="mt-1 hidden text-xs leading-5 text-slate-500 sm:block">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mt-6 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-300">Start with a FREE workspace, configure your plant, and add paid capacity only when you need it.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link href="/register?plan=FREE" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#E9500E] px-5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(233,80,14,0.24)]">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
              <Link href="/book-demo" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] px-5 text-sm font-bold text-white hover:bg-white/[0.08]">Book Demo</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
