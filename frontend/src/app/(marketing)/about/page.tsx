import Link from "next/link";
import { BarChart3, Boxes, CheckCircle2, Factory, Link2, Receipt, Smartphone } from "lucide-react";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";
import { AboutHero } from "@/components/marketing/AboutHero";

export const metadata = buildMarketingMetadata({
  title: "About BrickOps by JASIQ Labs",
  description: "Learn why JASIQ Labs built BrickOps for the connected production, stock, sales, payment, labour and reporting workflows of brick factories.",
  path: "/about"
});

const principles = [
  {
    number: "01",
    eyebrow: "DOMAIN FIRST",
    title: "Built around brick manufacturing",
    text: "BrickOps starts with plant operations such as raw materials, brick-size production, damage, finished stock, sales and account histories instead of a generic ERP menu.",
    icon: Factory,
    tone: {
      surface: "border-orange-200/80 bg-[#FFF5F0] text-[#E9500E]",
      label: "text-[#E9500E]",
      divider: "bg-[#E9500E]",
      check: "text-[#E9500E]",
    },
    benefits: [
      "Brick-size and grade aware",
      "Batch, kiln and stock tracking",
      "Plant-friendly workflows"
    ]
  },
  {
    number: "02",
    eyebrow: "CONNECTED RECORDS",
    title: "One operation can update more than one business view",
    text: "Purchases, production, sales and payments are designed to remain connected to stock and account histories so teams do not have to reconstruct the picture later.",
    icon: Link2,
    tone: {
      surface: "border-emerald-200/80 bg-emerald-50/70 text-emerald-600",
      label: "text-emerald-600",
      divider: "bg-emerald-600",
      check: "text-emerald-600",
    },
    benefits: [
      "Stock & account always in sync",
      "No manual re-entry",
      "Real-time updates across modules"
    ]
  },
  {
    number: "03",
    eyebrow: "PRACTICAL ACCESS",
    title: "Designed for plant, office and phone",
    text: "The public product direction is responsive and role-aware so owners, managers, accountants and operating staff can work from the devices appropriate to their responsibility.",
    icon: Smartphone,
    tone: {
      surface: "border-blue-200/80 bg-blue-50/70 text-[#3157A3]",
      label: "text-[#3157A3]",
      divider: "bg-[#3157A3]",
      check: "text-[#3157A3]",
    },
    benefits: [
      "Role-based dashboards",
      "Mobile-first for plant use",
      "Secure access for every user"
    ]
  }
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
        <AboutHero />

        <section className="pt-4 sm:pt-6 lg:pt-8 pb-10 sm:pb-14 lg:pb-16 bg-[#FBFAF7]">
          <div className="mx-auto w-full max-w-[1240px] px-3.5 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center justify-center gap-2">
                <span aria-hidden className="h-[1.5px] w-4 sm:w-5 rounded-full bg-[#E9500E]/40" />
                <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.18em] sm:tracking-[0.20em] text-[#D9470A]">
                  WHY THE PRODUCT IS DIFFERENT
                </p>
                <span aria-hidden className="h-[1.5px] w-4 sm:w-5 rounded-full bg-[#E9500E]/40" />
              </div>

              <h2 className="mt-2.5 sm:mt-3 text-2xl xs:text-[28px] sm:text-3xl lg:text-[42px] font-extrabold tracking-[-0.035em] text-[#0F1B33] leading-[1.18] sm:leading-[1.14] lg:leading-[1.10]">
                Start from the factory workflow,<br className="hidden sm:inline" />{" "}not from generic software screens.
              </h2>

              <p className="mt-2 sm:mt-3 text-sm sm:text-base lg:text-[17px] leading-relaxed text-slate-600 max-w-2xl mx-auto font-normal">
                BrickOps is built specifically for brick manufacturers. Every feature reflects how your factory actually operates.
              </p>

              <div aria-hidden className="mt-2.5 sm:mt-3 h-[2px] sm:h-[2.5px] w-7 sm:w-8 rounded-full bg-[#E9500E] mx-auto" />
            </div>

            {/* Cards Grid */}
            <div className="mt-6 sm:mt-8 lg:mt-10 grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3 lg:gap-6 items-stretch">
              {principles.map(({ number, eyebrow, title, text, icon: Icon, tone, benefits }) => (
                <article
                  key={title}
                  className="flex flex-col justify-between rounded-2xl sm:rounded-[22px] border border-slate-200/90 bg-white p-4.5 sm:p-6 lg:p-7 shadow-[0_4px_20px_rgba(15,27,51,0.03)] hover:shadow-[0_12px_36px_rgba(15,27,51,0.07)] hover:border-slate-300/90 hover:-translate-y-[2px] sm:hover:-translate-y-[3px] transition-all duration-200 motion-reduce:transform-none active:scale-[0.99]"
                >
                  {/* Top Content Area */}
                  <div className="flex flex-col">
                    {/* Icon */}
                    <div className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl sm:rounded-2xl border ${tone.surface}`}>
                      <Icon className="h-5 w-5 sm:h-5.5 sm:w-5.5" />
                    </div>

                    {/* Number / Eyebrow */}
                    <div className="mt-3.5 sm:mt-4">
                      <p className={`text-xs sm:text-[13px] font-extrabold uppercase tracking-[0.16em] ${tone.label}`}>
                        {number} {eyebrow}
                      </p>
                      <div className={`mt-1 h-[2px] w-5 sm:w-6 rounded-full ${tone.divider}`} />
                    </div>

                    {/* Title */}
                    <h3 className="mt-2.5 text-base sm:text-lg lg:text-[20px] font-bold text-[#0F1B33] leading-[1.25] sm:leading-[1.2]">
                      {title}
                    </h3>

                    {/* Body Copy */}
                    <p className="mt-2 text-xs sm:text-[14px] leading-[1.55] sm:leading-[1.6] text-slate-600">
                      {text}
                    </p>
                  </div>

                  {/* Bottom Integrated Benefit Checklist Area */}
                  <div className="mt-4 sm:mt-5 border-t border-slate-100/90 pt-3.5 sm:pt-4">
                    <div className="space-y-2 sm:space-y-2.5">
                      {benefits.map((benefit) => (
                        <div key={benefit} className="flex items-center gap-2 sm:gap-2.5">
                          <CheckCircle2 className={`h-3.5 w-3.5 sm:h-4 sm:w-4 flex-none ${tone.check}`} />
                          <span className="text-[11.5px] sm:text-[13px] font-medium text-slate-700">
                            {benefit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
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
