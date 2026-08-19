import { EverydayOperations } from "./EverydayOperations";
import { HomepageClosingSections } from "./HomepageClosingSections";
import { PlantProblemSolution } from "./PlantProblemSolution";
import { PremiumHero } from "./PremiumHero";
import { PremiumHowItWorks } from "./PremiumHowItWorks";
import { PublicSiteShell } from "./PublicSiteShell";
import { RecordTrust } from "./RecordTrust";
import { getHomepageStructuredData } from "@/lib/seo/site";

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
        <HomepageClosingSections />
      </main>
    </PublicSiteShell>
  );
}
