import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EverydayOperations } from "./EverydayOperations";
import { PlantProblemSolution } from "./PlantProblemSolution";
import { PremiumHero } from "./PremiumHero";
import { PremiumHowItWorks } from "./PremiumHowItWorks";
import { PublicSiteShell } from "./PublicSiteShell";
import { PublicPricing } from "./PublicPricing";
import { RecordTrust } from "./RecordTrust";
import { getHomepageStructuredData, siteConfig } from "@/lib/seo/site";
import { marketingFaqs } from "@/modules/marketing/public-content";

export function PublicHomepage() {
  const structuredData = getHomepageStructuredData();

  return (
    <PublicSiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <main className="overflow-hidden bg-white">
        <PremiumHero />

        <PlantProblemSolution />

        <EverydayOperations />

        <PremiumHowItWorks />

        <RecordTrust />

        <section className="border-y border-slate-200 bg-[#F5F7FB] py-16 sm:py-20 lg:py-24" id="pricing-preview">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Pricing</p>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl lg:text-[44px]">Start free. Upgrade when your factory needs more.</h2>
                <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">FREE is a real ₹0 BrickOps plan with no card required. Paid pricing is shown only when the current published price is available.</p>
              </div>
              <Link href="/pricing" className="inline-flex min-h-11 items-center font-semibold text-orange-700 hover:text-orange-800">Compare all plans <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </div>
            <PublicPricing preview />
          </div>
        </section>

        <section className="py-16 sm:py-20 lg:py-24">
          <div className="mx-auto grid w-full max-w-[1120px] gap-8 px-4 sm:px-6 lg:grid-cols-[0.72fr_1.28fr] lg:px-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">FAQ</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl">Questions before you start.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">The practical things factory owners and teams usually want to confirm before setup.</p>
            </div>
            <div className="divide-y divide-slate-200 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
              {marketingFaqs.map((item) => (
                <details key={item.question} className="group px-5 sm:px-6">
                  <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-5 py-4 font-semibold text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-orange-100">
                    <span>{item.question}</span>
                    <span aria-hidden className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-slate-100 text-lg font-medium text-slate-500 transition group-open:rotate-45 group-open:bg-orange-50 group-open:text-orange-700">+</span>
                  </summary>
                  <p className="max-w-2xl pb-5 pr-10 text-sm leading-6 text-slate-600">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[#0D1930] py-16 text-white sm:py-20 lg:py-24">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(233,80,14,0.28),transparent_42%)]" />
          <div className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center px-4 text-center sm:px-6 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-300">Start your factory workspace</p>
            <h2 className="mt-4 max-w-4xl text-3xl font-bold tracking-[-0.03em] sm:text-4xl lg:text-[48px] lg:leading-[1.08]">Start BrickOps free. Build the operating picture from your real factory records.</h2>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300">Create your FREE account without a card and begin setup. If you want guidance first, book a free demo and we can walk through the factory workflow.</p>
            <div className="mt-8 flex w-full max-w-xl flex-col gap-3 sm:flex-row sm:justify-center">
              <Link href="/register?plan=FREE" className="inline-flex min-h-[54px] flex-1 items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white shadow-[0_18px_40px_rgba(233,80,14,0.24)]">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
              <Link href="/pricing" className="inline-flex min-h-[54px] flex-1 items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-6 font-semibold text-white hover:bg-white/10">View Pricing</Link>
              <Link href="/book-demo" className="inline-flex min-h-[54px] flex-1 items-center justify-center rounded-2xl px-5 font-semibold text-slate-300 hover:text-white">Book Demo</Link>
            </div>
            <p className="mt-5 text-sm font-medium text-slate-400">FREE plan · ₹0 · No card required</p>
            {siteConfig.isWhatsappConfigured ? <a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" className="mt-3 text-sm font-semibold text-emerald-300 hover:text-emerald-200">Prefer WhatsApp? Chat with BrickOps</a> : null}
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
