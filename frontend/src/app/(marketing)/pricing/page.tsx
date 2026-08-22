import Link from "next/link";
import { ArrowRight, HelpCircle, ShieldCheck, Sparkles } from "lucide-react";
import { PricingHero } from "@/components/marketing/PricingHero";
import { DeferredPublicPricing } from "@/components/marketing/DeferredMarketingWidgets";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Pricing | Paid Plans with Configurable Trials",
  description: "Compare current BrickOps paid plans for brick manufacturers. Prices, billing cycles and trial availability come from the live BrickOps billing configuration.",
  path: "/pricing"
});

export default function PricingPage() {
  return (
    <PublicSiteShell>
      <main className="bg-[#FBFAF7]">
        <PricingHero />

        <section id="plans" className="scroll-mt-24 py-10 sm:py-12 lg:py-16">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="mb-8 text-center sm:mb-10">
              <h2 className="text-xl font-bold tracking-tight text-[#0F1B33] sm:text-2xl lg:text-3xl">
                <span className="text-[#E9500E] font-extrabold">• •</span> Choose the plan that&apos;s right for <span className="text-[#E9500E]">your plant</span> <span className="text-[#E9500E] font-extrabold">• •</span>
              </h2>
            </div>
            <DeferredPublicPricing />
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white py-10 sm:py-12 lg:py-14">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Before you choose</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">Commercially simple. Operationally safe.</h2>
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              <article className="rounded-[28px] border border-emerald-200 bg-[linear-gradient(145deg,#f2fff8_0%,#ffffff_82%)] p-6">
                <ShieldCheck className="h-6 w-6 text-emerald-700" />
                <h3 className="mt-4 text-xl font-bold text-[#0F1B33]">Core controls stay fundamental</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Tenant isolation, role-aware access and operational record integrity are product fundamentals rather than decorative pricing claims.</p>
              </article>
              <article className="rounded-[28px] border border-orange-200 bg-[linear-gradient(145deg,#fff8f2_0%,#ffffff_82%)] p-6">
                <HelpCircle className="h-6 w-6 text-[#E9500E]" />
                <h3 className="mt-4 text-xl font-bold text-[#0F1B33]">A demo is optional</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Use the self-serve route when the plan is clear, or book a walkthrough if you want help matching BrickOps to your factory workflow.</p>
                <Link href="/book-demo" className="mt-4 inline-flex items-center text-sm font-bold text-[#D9470A]">Book a Free Demo <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </article>
              <article className="rounded-[28px] border border-[#1D3152] bg-[#0D1930] p-6 text-white shadow-[0_20px_60px_rgba(13,25,48,0.14)]">
                <Sparkles className="h-6 w-6 text-orange-300" />
                <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-orange-300">Try before paying where offered</p>
                <h3 className="mt-2 text-xl font-bold">Start with the paid plan you actually want to use.</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300">If that plan includes a trial, BrickOps shows the exact duration before signup. If it does not, payment is required first.</p>
                <Link href="#plans" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#E9500E] px-4 text-sm font-bold text-white">View plans <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </article>
            </div>
          </div>
        </section>

        <section className="bg-[#F6F7F4] py-10 sm:py-12 lg:py-14">
          <div className="mx-auto flex w-full max-w-[980px] flex-col items-center px-4 text-center sm:px-6">
            <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A]">Need help deciding?</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">Show us how your plant works. We can focus the demo on the right workflows.</h2>
            <div className="mt-6 flex w-full max-w-lg flex-col gap-3 sm:flex-row">
              <Link href="#plans" className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-bold text-white">Choose a plan</Link>
              <Link href="/book-demo" className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 font-bold text-[#0F1B33]">Book Demo</Link>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
