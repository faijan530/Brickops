import { BookDemoHero } from "@/components/marketing/BookDemoHero";
import { BookDemoFoundingForm } from "@/components/marketing/BookDemoFoundingForm";
import { BookDemoSections } from "@/components/marketing/BookDemoSections";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "First 100 Verified Brick Plants Get BrickOps FREE | Book Demo",
  description: "Claim your free BrickOps founding slot. Digitize brick plant production, live stock, sales, customer dues and daily profits with WhatsApp and phone support.",
  path: "/book-demo"
});

export default function BookDemoPage() {
  return (
    <PublicSiteShell>
      <main className="relative overflow-hidden bg-[#FAF9F6]">
        {/* Ambient background glows */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_8%,rgba(233,80,14,0.08),transparent_28%),radial-gradient(circle_at_88%_18%,rgba(5,150,105,0.07),transparent_25%),radial-gradient(circle_at_50%_75%,rgba(37,99,235,0.04),transparent_35%)]"
        />

        <div className="relative mx-auto w-full max-w-[1260px] px-3.5 py-4 sm:px-6 sm:py-8 lg:px-8 lg:py-12">
          {/* TOP HERO & LEAD FORM GRID */}
          <section className="grid grid-cols-1 gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:items-start lg:gap-10 xl:gap-12">
            {/* Left Hero Column (Hidden on mobile so user lands directly on the form) */}
            <div className="hidden w-full lg:block">
              <BookDemoHero />
            </div>

            {/* Right Founding 100 Form Card (Sticky on desktop) */}
            <div className="w-full lg:sticky lg:top-24">
              <BookDemoFoundingForm />
            </div>
          </section>

          {/* SECONDARY SECTIONS: PROCESS, MATRIX, OFFER, CONTACT */}
          <BookDemoSections />
        </div>
      </main>
    </PublicSiteShell>
  );
}

