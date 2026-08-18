import Image from "next/image";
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
    tone: "bg-slate-100 text-slate-700 ring-slate-200"
  }
] as const;

export function PremiumHero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-slate-200 bg-[#FCFDFE]">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_78%_20%,rgba(15,27,51,0.055),transparent_34%),radial-gradient(circle_at_12%_12%,rgba(233,80,14,0.055),transparent_26%)]" />
      <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[54%] opacity-[0.10] lg:block [background-image:radial-gradient(rgba(15,27,51,0.22)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(to_left,black,transparent_85%)]" />

      <div className="relative mx-auto w-full max-w-[1360px] px-5 pb-8 pt-9 sm:px-6 sm:pb-10 sm:pt-12 lg:px-8 lg:pb-0 lg:pt-11">
        <div className="grid gap-8 lg:min-h-[535px] lg:grid-cols-[0.9fr_1.1fr] lg:items-center xl:grid-cols-[0.88fr_1.12fr] xl:gap-10">
          <div className="relative z-20 lg:pb-16">
            <p className="max-w-[520px] text-[11px] font-bold uppercase leading-5 tracking-[0.18em] text-[#D9470A] sm:text-xs lg:text-[13px]">
              Built specifically for fly-ash brick manufacturers
            </p>

            <h1 className="mt-4 max-w-[610px] text-[38px] font-bold leading-[1.04] tracking-[-0.045em] text-[#0F1B33] sm:text-[48px] lg:text-[56px] xl:text-[60px]">
              Run your fly-ash brick plant from <span className="text-[#E9500E]">one simple platform.</span>
            </h1>

            <p className="mt-4 max-w-[570px] text-[16px] leading-7 text-slate-600 sm:text-[18px] sm:leading-8">
              Manage production, raw materials, finished stock, sales, customer/vendor dues, labour, expenses and reports — all in one connected system built for fly-ash brick plants.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register?plan=FREE"
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[#E9500E] px-7 text-base font-semibold text-white shadow-[0_14px_30px_rgba(233,80,14,0.22)] transition hover:-translate-y-0.5 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              >
                Start Free <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
              <Link
                href="/book-demo"
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-[#10203E] bg-white px-7 text-base font-semibold text-[#10203E] shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              >
                Book Free Demo
              </Link>
            </div>

            <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-[#0F1B33]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>₹0 FREE plan</span>
              <span className="text-slate-300">·</span>
              <span className="font-medium text-slate-600">No card required</span>
            </div>
          </div>

          <div className="relative z-10 lg:mr-0 xl:-mr-3">
            <div aria-hidden className="absolute -inset-6 rounded-[48px] bg-[radial-gradient(circle_at_center,rgba(15,27,51,0.09),transparent_68%)] blur-2xl" />

            <div className="relative hidden overflow-hidden rounded-[26px] border border-slate-200/90 bg-white p-2 shadow-[0_28px_70px_rgba(15,27,51,0.16)] lg:block lg:rotate-[-0.35deg]">
              <div className="overflow-hidden rounded-[20px] bg-slate-50">
                <Image
                  src="/marketing/dashboard_img.png"
                  alt="BrickOps dashboard showing production, stock, sales, collections and account summaries"
                  width={1600}
                  height={1000}
                  priority
                  sizes="(max-width: 1200px) 55vw, 720px"
                  className="h-auto w-full"
                />
              </div>
            </div>

            <div className="relative mx-auto mt-1 h-[255px] max-w-[430px] overflow-hidden rounded-[26px] border border-slate-200 bg-white p-2 shadow-[0_24px_60px_rgba(15,27,51,0.14)] sm:h-[330px] lg:hidden">
              <div className="relative h-full overflow-hidden rounded-[20px] bg-slate-50">
                <Image
                  src="/marketing/dashboard_img.png"
                  alt="BrickOps responsive dashboard preview"
                  fill
                  priority
                  sizes="(max-width: 640px) 100vw, 430px"
                  className="object-cover object-[76%_center]"
                />
              </div>
            </div>
          </div>
        </div>

        <div aria-hidden className="pointer-events-none absolute bottom-[76px] left-0 z-0 hidden h-[112px] w-[49%] overflow-hidden lg:block">
          <Image
            src="/marketing/flyash-plant-hero.svg"
            alt=""
            width={1300}
            height={200}
            className="h-full w-full object-cover object-bottom opacity-55 [mask-image:linear-gradient(to_right,black_66%,transparent_100%)]"
          />
        </div>

        <div className="relative z-30 mt-6 overflow-hidden rounded-[24px] border border-slate-200 bg-white/95 shadow-[0_16px_42px_rgba(15,23,42,0.09)] backdrop-blur lg:-mt-8 lg:mb-[-28px]">
          <div className="grid grid-cols-2 lg:grid-cols-4">
            {trustItems.map(({ title, description, icon: Icon, tone }, index) => (
              <div
                key={title}
                className={`flex gap-3 px-4 py-4 sm:gap-4 sm:px-5 lg:py-5 ${index % 2 ? "border-l border-slate-200" : ""} ${index >= 2 ? "border-t border-slate-200 lg:border-t-0" : ""} ${index > 0 ? "lg:border-l lg:border-slate-200" : ""}`}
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

      <div className="h-5 lg:h-[52px]" aria-hidden />
    </section>
  );
}
