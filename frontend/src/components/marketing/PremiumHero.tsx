import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Factory, Landmark, ShieldCheck, Smartphone } from "lucide-react";

const trustItems = [
  {
    title: "Built for Fly-Ash Plants",
    description: "Production, materials, stock, sales and accounts shaped around brick-manufacturing workflows.",
    icon: Factory,
    tone: "bg-orange-50 text-orange-700 ring-orange-100"
  },
  {
    title: "Works Across Devices",
    description: "Use BrickOps from desktop, tablet or mobile wherever your team is working.",
    icon: Smartphone,
    tone: "bg-blue-50 text-blue-700 ring-blue-100"
  },
  {
    title: "Role-Based Access",
    description: "Give owners, managers, accountants and staff access relevant to their responsibilities.",
    icon: ShieldCheck,
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-100"
  },
  {
    title: "Plant-Level Operations",
    description: "Keep production, stock and operational records connected to the relevant plant.",
    icon: Landmark,
    tone: "bg-slate-100 text-slate-700 ring-slate-200"
  }
] as const;

export function PremiumHero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-slate-200 bg-[#FCFDFE]">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_78%_20%,rgba(15,27,51,0.07),transparent_32%),radial-gradient(circle_at_14%_14%,rgba(233,80,14,0.07),transparent_24%)]" />
      <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[56%] opacity-[0.17] lg:block [background-image:radial-gradient(rgba(15,27,51,0.22)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:linear-gradient(to_left,black,transparent_82%)]" />

      <div className="relative mx-auto w-full max-w-[1440px] px-4 pb-10 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pb-0 lg:pt-16">
        <div className="grid gap-10 lg:min-h-[610px] lg:grid-cols-[0.78fr_1.22fr] lg:items-center xl:grid-cols-[0.72fr_1.28fr]">
          <div className="relative z-20 pb-4 lg:pb-24">
            <p className="text-xs font-bold uppercase tracking-[0.19em] text-[#D9470A] sm:text-sm">Built specifically for fly-ash brick manufacturers</p>

            <h1 className="mt-5 max-w-[650px] text-[42px] font-bold leading-[1.05] tracking-[-0.048em] text-[#0F1B33] sm:text-[54px] lg:text-[62px] xl:text-[66px]">
              Run your fly-ash brick plant from <span className="text-[#E9500E]">one simple platform.</span>
            </h1>

            <p className="mt-5 max-w-[590px] text-lg leading-8 text-slate-600 sm:text-[19px] sm:leading-8">
              Manage production, raw materials, finished stock, sales, customer/vendor dues, labour, expenses and reports — all in one connected system built for fly-ash brick plants.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register?plan=FREE"
                className="inline-flex min-h-[56px] items-center justify-center rounded-xl bg-[#E9500E] px-7 text-base font-semibold text-white shadow-[0_16px_34px_rgba(233,80,14,0.24)] transition hover:-translate-y-0.5 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              >
                Start Free <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
              <Link
                href="/book-demo"
                className="inline-flex min-h-[56px] items-center justify-center rounded-xl border border-[#10203E] bg-white px-7 text-base font-semibold text-[#10203E] shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              >
                Book Free Demo
              </Link>
            </div>

            <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#0F1B33]">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>₹0 FREE plan</span>
              <span className="text-slate-300">·</span>
              <span className="font-medium text-slate-600">No card required</span>
            </div>
          </div>

          <div className="relative z-10 lg:-mr-14 xl:-mr-20">
            <div aria-hidden className="absolute -inset-8 rounded-[52px] bg-[radial-gradient(circle_at_center,rgba(15,27,51,0.10),transparent_66%)] blur-2xl" />
            <div className="relative overflow-hidden rounded-[28px] border border-slate-200/90 bg-white p-2 shadow-[0_34px_80px_rgba(15,27,51,0.18)] lg:rotate-[-0.7deg]">
              <div className="overflow-hidden rounded-[22px] bg-slate-50">
                <Image
                  src="/marketing/dashboard_img.png"
                  alt="BrickOps dashboard showing production, stock, sales, collections and account summaries"
                  width={1600}
                  height={1000}
                  priority
                  sizes="(max-width: 1024px) 100vw, 64vw"
                  className="h-auto w-full"
                />
              </div>
            </div>
          </div>
        </div>

        <div aria-hidden className="pointer-events-none absolute bottom-[82px] left-0 z-0 hidden h-[150px] w-[54%] overflow-hidden lg:block">
          <Image
            src="/marketing/flyash-plant-hero.svg"
            alt=""
            width={1300}
            height={200}
            className="h-full w-full object-cover object-bottom opacity-85 [mask-image:linear-gradient(to_right,black_72%,transparent_100%)]"
          />
        </div>

        <div className="relative z-30 mt-8 overflow-hidden rounded-[26px] border border-slate-200 bg-white/95 shadow-[0_18px_50px_rgba(15,23,42,0.10)] backdrop-blur lg:-mt-10 lg:mb-[-34px]">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4">
            {trustItems.map(({ title, description, icon: Icon, tone }, index) => (
              <div key={title} className={`flex gap-4 px-5 py-5 sm:px-6 lg:py-6 ${index ? "border-t border-slate-200 sm:border-t-0 sm:[&:nth-child(even)]:border-l lg:border-l lg:[&:nth-child(even)]:border-l" : ""}`}>
                <span className={`flex h-12 w-12 flex-none items-center justify-center rounded-full ring-1 ${tone}`}><Icon className="h-6 w-6" /></span>
                <div>
                  <h2 className="text-sm font-bold text-[#0F1B33]">{title}</h2>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="h-0 lg:h-[60px]" aria-hidden />
    </section>
  );
}
