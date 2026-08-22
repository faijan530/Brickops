import Link from "next/link";
import { PricingHero } from "@/components/marketing/PricingHero";
import { DeferredPublicPricing } from "@/components/marketing/DeferredMarketingWidgets";
import { BeforeYouChoose } from "@/components/marketing/BeforeYouChoose";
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

        <section id="plans" className="scroll-mt-24 py-8 sm:py-10 lg:py-12">
          <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
            <DeferredPublicPricing />
          </div>
        </section>

        <BeforeYouChoose />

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
