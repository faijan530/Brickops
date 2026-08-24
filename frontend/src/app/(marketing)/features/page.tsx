import { FeaturesHero } from "@/components/marketing/FeaturesHero";
import { FeaturesGrid } from "@/components/marketing/FeaturesGrid";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Features - Production, Inventory, Sales, Labour & Reports",
  description: "Explore BrickOps features for brick production, raw material inventory, sales and billing, customer and vendor accounts, labour, expenses and management reporting.",
  path: "/features"
});

export default function FeaturesPage() {
  return (
    <PublicSiteShell>
      <main className="bg-[#FAFAF8]">
        <FeaturesHero />
        <FeaturesGrid />
      </main>
    </PublicSiteShell>
  );
}
