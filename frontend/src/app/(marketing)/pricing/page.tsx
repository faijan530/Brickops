import Link from "next/link";
import { ArrowRight, CheckCircle2, HelpCircle, ShieldCheck } from "lucide-react";
import { PublicPricing } from "@/components/marketing/PublicPricing";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Pricing | Start Free, Upgrade When You Need More",
  description: "Compare BrickOps FREE and paid plans for brick manufacturers. Start without a card, choose monthly or annual billing, and upgrade as your factory grows.",
  path: "/pricing"
});

export default function PricingPage() {
  return (
    <PublicSiteShell>
      <main>
        <section className="relative overflow-hidden border-b border-slate-200 bg-[radial-gradient(circle_at_85%_0%,rgba(233,80,14,0.12),transparent_28%),linear-gradient(180deg,#ffffff_0%,#f7f9fc_100%)] py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Simple, transparent pricing</p>
              <h1 className="mt-3 text-4xl font-bold tracking-[-0.045em] text-[#0F1B33] sm:text-5xl lg:text-[58px] lg:leading-[1.05]">Choose the BrickOps plan that fits your plant</h1>
              <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-600">Start free. Upgrade whenever your factory needs more capability. No forced sales call, no hidden per-entry charge, and no card required for FREE.</p>
              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-slate-600">
                {["FREE plan available", "Monthly or annual billing", "Server-confirmed pricing", "Self-serve upgrades"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" />{item}</span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-18">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <PublicPricing />
          </div>
        </section>

        <section className="border-y border-slate-200 bg-[#F7F9FC] py-14 sm:py-16">
          <div className="mx-auto grid w-full max-w-[1240px] gap-5 px-4 sm:px-6 lg:grid-cols-3 lg:px-8">
            <article className="rounded-[24px] border border-slate-200 bg-white p-6">
              <ShieldCheck className="h-6 w-6 text-orange-700" />
              <h2 className="mt-4 text-lg font-bold text-slate-950">Core safety is never an upsell</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">Tenant isolation, role-based access, operational history and data-integrity controls remain platform fundamentals rather than premium add-ons.</p>
            </article>
            <article className="rounded-[24px] border border-slate-200 bg-white p-6">
              <HelpCircle className="h-6 w-6 text-orange-700" />
              <h2 className="mt-4 text-lg font-bold text-slate-950">Not sure which plan fits?</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">Book a walkthrough if you want help deciding. A demo is optional; standard plans remain self-serve.</p>
              <Link href="/book-demo" className="mt-4 inline-flex items-center text-sm font-semibold text-orange-700">Book a Free Demo <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </article>
            <article className="rounded-[24px] border border-slate-200 bg-[#0F1B33] p-6 text-white">
              <p className="text-sm font-semibold text-orange-300">Start without purchase pressure</p>
              <h2 className="mt-3 text-xl font-bold">Use BrickOps FREE, then upgrade when the value is clear.</h2>
              <Link href="/register?plan=FREE" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-950">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </article>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
