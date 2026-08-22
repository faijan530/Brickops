import Link from "next/link";
import { ArrowRight, BarChart3, Boxes, Factory, Link2, Receipt, Smartphone } from "lucide-react";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "About BrickOps by JASIQ Labs",
  description: "Learn why JASIQ Labs built BrickOps for the connected production, stock, sales, payment, labour and reporting workflows of brick factories.",
  path: "/about"
});

const principles = [
  { eyebrow: "Domain first", title: "Built around brick manufacturing", text: "BrickOps starts with plant operations such as raw materials, brick-size production, damage, finished stock, sales and account histories instead of a generic ERP menu.", icon: Factory, tone: "border-orange-200 bg-orange-50/60 text-[#E9500E]" },
  { eyebrow: "Connected records", title: "One operation can update more than one business view", text: "Purchases, production, sales and payments are designed to remain connected to stock and account histories so teams do not have to reconstruct the picture later.", icon: Link2, tone: "border-emerald-200 bg-emerald-50/60 text-emerald-700" },
  { eyebrow: "Practical access", title: "Designed for plant, office and phone", text: "The public product direction is responsive and role-aware so owners, managers, accountants and operating staff can work from the devices appropriate to their responsibility.", icon: Smartphone, tone: "border-blue-200 bg-blue-50/60 text-[#3157A3]" }
] as const;

const operatingSteps = [
  {
    number: "01",
    title: "Configure plants, materials and brick sizes",
    icon: Factory,
  },
  {
    number: "02",
    title: "Record purchases, production, sales and payments",
    icon: Receipt,
  },
  {
    number: "03",
    title: "Keep stock and account histories connected",
    icon: Boxes,
  },
  {
    number: "04",
    title: "Review reports and follow-up from recorded operations",
    icon: BarChart3,
  },
] as const;

export default function AboutPage() {
  return (
    <PublicSiteShell>
      <main className="bg-[#FBFAF7]">
        <section className="relative overflow-hidden bg-[#0D1930] py-16 text-white sm:py-20 lg:py-24">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_82%_10%,rgba(233,80,14,0.30),transparent_28%),linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] [background-size:auto,44px_44px,44px_44px]" />
          <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-orange-300 sm:text-sm">About BrickOps</p>
              <h1 className="mt-4 text-4xl font-bold tracking-[-0.045em] sm:text-5xl lg:text-[60px] lg:leading-[1.04]">Built around the operating reality of Bricks plants.</h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">BrickOps by JASIQ Labs brings production, materials, finished stock, sales, customer/vendor accounts, labour, expenses and reporting into connected factory workflows.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/features" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-bold text-white">Explore Features <ArrowRight className="ml-2 h-4 w-4" /></Link>
                <Link href="/book-demo" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] px-6 font-bold text-white">Book a Free Demo</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Why the product is different</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">Start from the factory workflow, not from generic software screens.</h2>
            </div>
            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {principles.map(({ eyebrow, title, text, icon: Icon, tone }) => (
                <article key={title} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,27,51,0.05)]">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${tone}`}><Icon className="h-6 w-6" /></span>
                  <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">{eyebrow}</p>
                  <h3 className="mt-2 text-xl font-bold text-[#0F1B33]">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200/80 bg-white py-12 sm:py-18 lg:py-24">
          <div className="mx-auto w-full max-w-[1340px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-14 lg:items-center">
              {/* Left Column */}
              <div className="lg:col-span-5 max-w-xl">
                <div className="inline-block">
                  <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.20em] text-[#E9500E]">
                    THE OPERATING MODEL
                  </p>
                  <div className="mt-1.5 sm:mt-2 h-[2.5px] w-7 sm:w-8 rounded-full bg-[#E9500E]" />
                </div>

                <h2 className="mt-3 sm:mt-4 text-2xl sm:text-4xl lg:text-[48px] font-extrabold tracking-[-0.035em] text-[#0F1B33] leading-[1.18] sm:leading-[1.12]">
                  Record the work once.
                  <br className="hidden sm:inline" />
                  {" "}Let connected views
                  <br className="hidden sm:inline" />
                  {" "}follow it.
                </h2>

                <p className="mt-3 sm:mt-4 max-w-[480px] text-sm sm:text-[17px] leading-relaxed text-slate-600">
                  BrickOps connects every step of your plant operations so you always see what’s happening and what’s next.
                </p>
              </div>

              {/* Right Column Timeline */}
              <div className="lg:col-span-7">
                <div className="space-y-5 sm:space-y-7">
                  {operatingSteps.map(({ number, title, icon: Icon }, index) => {
                    const isFirst = index === 0;
                    const isLast = index === operatingSteps.length - 1;

                    return (
                      <div
                        key={number}
                        className="group relative flex items-center gap-2.5 sm:gap-4 lg:gap-5 rounded-2xl transition-all duration-200"
                      >
                        {/* Step Circle Container with Continuous Centered Connector Line */}
                        <div className="relative flex h-10 w-10 sm:h-12 sm:w-12 flex-none items-center justify-center">
                          {/* Continuous line passing behind the mathematical center of circles */}
                          <div
                            aria-hidden
                            className={`absolute left-1/2 w-[1.5px] -translate-x-1/2 bg-orange-200/90 ${
                              isFirst
                                ? "top-1/2 -bottom-5 sm:-bottom-7"
                                : isLast
                                ? "-top-5 sm:-top-7 bottom-1/2"
                                : "-top-5 sm:-top-7 -bottom-5 sm:-bottom-7"
                            }`}
                          />

                          {/* Number Circle */}
                          <span className="relative z-10 flex h-10 w-10 sm:h-12 sm:w-12 flex-none items-center justify-center rounded-full bg-[#E9500E] text-xs sm:text-base font-bold text-white shadow-xs">
                            {number}
                          </span>
                        </div>

                        {/* Operational Icon Surface */}
                        <div className="flex h-10 w-10 sm:h-12 sm:w-12 flex-none items-center justify-center rounded-lg sm:rounded-[14px] border border-orange-100/90 bg-[#FFF5F0] text-[#E9500E] shadow-2xs transition-colors group-hover:border-orange-200 group-hover:bg-orange-100/60">
                          <Icon className="h-4.5 w-4.5 sm:h-6 sm:w-6" />
                        </div>

                        {/* Title Text */}
                        <p className="text-sm font-bold text-[#0F1B33] sm:text-[19px] sm:leading-snug">
                          {title}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto grid w-full max-w-[1100px] gap-6 px-4 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div className="rounded-[30px] border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(15,27,51,0.05)] sm:p-8">
              <div className="flex items-center gap-3"><Boxes className="h-6 w-6 text-emerald-700" /><p className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">BrickOps by JASIQ Labs</p></div>
              <h2 className="mt-4 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33]">A clearly identified product and support relationship.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">The public product is presented as “BrickOps by JASIQ Labs” so factory teams can identify the company that develops and supports the software.</p>
            </div>
            <div className="rounded-[30px] border border-[#1D3152] bg-[#0D1930] p-6 text-white sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-300">See the product</p>
              <h2 className="mt-3 text-2xl font-bold">Explore the workflows or start with a focused demo.</h2>
              <div className="mt-6 grid gap-2">
                <Link href="/features" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-white px-5 text-sm font-bold text-[#0F1B33]">Explore Features</Link>
                <Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 text-sm font-bold text-white">Book a Free Demo</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
