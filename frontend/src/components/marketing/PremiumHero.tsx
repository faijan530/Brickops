import Link from "next/link";
import { ArrowRight, Factory, Landmark, ShieldCheck, Smartphone } from "lucide-react";

const trustItems = [
  {
    title: "Built for Fly-Ash Plants",
    description: "Brick-manufacturing workflows, not generic ERP screens.",
    icon: Factory,
    tone: "bg-orange-50 text-orange-700 ring-orange-100"
  },
  {
    title: "Works Across Devices",
    description: "Use BrickOps from desktop, tablet or mobile.",
    icon: Smartphone,
    tone: "bg-blue-50 text-blue-700 ring-blue-100"
  },
  {
    title: "Role-Based Access",
    description: "Give each person access relevant to their work.",
    icon: ShieldCheck,
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-100"
  },
  {
    title: "Plant-Level Operations",
    description: "Keep operating records connected to the right plant.",
    icon: Landmark,
    tone: "bg-violet-50 text-violet-700 ring-violet-100"
  }
] as const;

export function PremiumHero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-slate-200 bg-[#F8F8F5]">
      <img
        src="/marketing/flyash-plant-hero-photo.svg"
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover object-[58%_center] sm:object-[60%_center] lg:object-center"
      />

      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.99)_0%,rgba(255,255,255,0.98)_52%,rgba(255,255,255,0.90)_70%,rgba(255,255,255,0.48)_100%)] lg:hidden"
      />
      <div
        aria-hidden
        className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(255,255,255,1)_0%,rgba(255,255,255,0.99)_28%,rgba(255,255,255,0.94)_38%,rgba(255,255,255,0.75)_47%,rgba(255,255,255,0.38)_57%,rgba(255,255,255,0.10)_72%,rgba(255,255,255,0)_100%)] lg:block"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-white/70 via-white/20 to-transparent"
      />

      <div className="relative mx-auto w-full max-w-[1440px] px-5 pb-7 pt-10 sm:px-6 sm:pb-9 sm:pt-12 lg:px-10 lg:pb-0 lg:pt-12 xl:px-12">
        <div className="flex min-h-[610px] items-start sm:min-h-[650px] lg:min-h-[610px] lg:items-center">
          <div className="relative z-20 max-w-[650px] lg:-mt-10 lg:w-[51%]">
            <p className="max-w-[560px] text-[11px] font-bold uppercase leading-5 tracking-[0.20em] text-[#D9470A] sm:text-xs lg:text-[13px]">
              Built specifically for fly-ash brick manufacturers
            </p>

            <h1 className="mt-4 max-w-[650px] text-[40px] font-bold leading-[1.035] tracking-[-0.047em] text-[#0F1B33] sm:text-[49px] lg:text-[58px] xl:text-[62px]">
              Run your fly-ash brick plant from <span className="text-[#E9500E]">one simple platform.</span>
            </h1>

            <p className="mt-5 max-w-[590px] text-[16px] leading-7 text-slate-600 sm:text-[18px] sm:leading-8">
              Manage production, raw materials, finished stock, sales, customer/vendor dues, labour, expenses and reports — all in one connected system built for fly-ash brick plants.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register?plan=FREE"
                className="inline-flex min-h-[54px] items-center justify-center rounded-xl bg-[#E9500E] px-7 text-base font-semibold text-white shadow-[0_16px_34px_rgba(233,80,14,0.24)] transition hover:-translate-y-0.5 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              >
                Start Free <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
              <Link
                href="/book-demo"
                className="inline-flex min-h-[54px] items-center justify-center rounded-xl border border-[#10203E] bg-white/90 px-7 text-base font-semibold text-[#10203E] shadow-sm backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              >
                Book Free Demo
              </Link>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-[#0F1B33]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>₹0 FREE plan</span>
              <span className="text-slate-300">·</span>
              <span className="font-medium text-slate-600">No card required</span>
            </div>
          </div>
        </div>

        <div className="relative z-30 overflow-hidden rounded-[24px] border border-white/70 bg-white/95 shadow-[0_18px_50px_rgba(15,23,42,0.12)] backdrop-blur-xl lg:-mt-[68px] lg:mb-[-30px]">
          <div className="grid grid-cols-2 lg:grid-cols-4">
            {trustItems.map(({ title, description, icon: Icon, tone }, index) => (
              <div
                key={title}
                className={`flex gap-3 px-4 py-4 sm:gap-4 sm:px-5 lg:px-6 lg:py-5 ${index % 2 ? "border-l border-slate-200/80" : ""} ${index >= 2 ? "border-t border-slate-200/80 lg:border-t-0" : ""} ${index > 0 ? "lg:border-l lg:border-slate-200/80" : ""}`}
              >
                <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full ring-1 sm:h-11 sm:w-11 ${tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[13px] font-bold leading-5 text-[#0F1B33] sm:text-sm">{title}</h2>
                  <p className="mt-1 hidden text-[13px] leading-5 text-slate-600 sm:block lg:text-sm">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="h-4 lg:h-[46px]" aria-hidden />
    </section>
  );
}
