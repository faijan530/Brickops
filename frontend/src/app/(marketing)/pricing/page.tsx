import Link from "next/link";
import { PricingHero } from "@/components/marketing/PricingHero";
import { DeferredPublicPricing } from "@/components/marketing/DeferredMarketingWidgets";
import { BeforeYouChoose } from "@/components/marketing/BeforeYouChoose";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

import { PricingDecisionCTA } from "@/components/marketing/PricingDecisionCTA";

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

        <PricingDecisionCTA />
      </main>
    </PublicSiteShell>
  );
}
