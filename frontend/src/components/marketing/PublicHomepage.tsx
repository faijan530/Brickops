import {
  Blocks,
  Box,
  BrickWall,
  Check,
  Factory,
  Layers3,
  Shapes,
  Sparkles
} from "lucide-react";
import { EverydayOperations } from "./EverydayOperations";
import { HomepageClosingSections } from "./HomepageClosingSections";
import { PlantProblemSolution } from "./PlantProblemSolution";
import { PremiumHero } from "./PremiumHero";
import { PremiumHowItWorks } from "./PremiumHowItWorks";
import { PublicSiteShell } from "./PublicSiteShell";
import { RecordTrust } from "./RecordTrust";
import { getHomepageStructuredData } from "@/lib/seo/site";

const supportedPlants = [
  {
    title: "Fly Ash Bricks",
    subtitle: "Best fit for BrickOps",
    materials: "Fly Ash • Stone Dust • Cement/Lime • Gypsum",
    sizes: "9×4×3 inch, 190×90×90 mm & custom sizes",
    support: "Full BrickOps support",
    icon: BrickWall,
    visual: "brick"
  },
  {
    title: "Solid Concrete Blocks",
    subtitle: "Cement / concrete block plants",
    materials: "Cement • Sand • Stone Dust • Aggregate",
    sizes: "4 inch • 6 inch • 8 inch & custom sizes",
    support: "Full BrickOps support",
    icon: Box,
    visual: "solid"
  },
  {
    title: "Hollow Blocks",
    subtitle: "Multiple block thicknesses",
    materials: "Cement • Sand • Stone Dust • Aggregate",
    sizes: "4 inch • 6 inch • 8 inch & custom sizes",
    support: "Full BrickOps support",
    icon: Blocks,
    visual: "hollow"
  },
  {
    title: "Paver & Interlocking Blocks",
    subtitle: "Shapes, colours and grades",
    materials: "Cement • Stone Dust • Aggregate • Pigment",
    sizes: "60 mm • 80 mm • 100 mm & custom variants",
    support: "Full BrickOps support",
    icon: Shapes,
    visual: "paver"
  },
  {
    title: "AAC Blocks",
    subtitle: "Commercial operations supported",
    materials: "Fly Ash/Silica • Cement • Lime • Gypsum",
    sizes: "75–250 mm thickness & custom sizes",
    support: "Business operations support",
    icon: Layers3,
    visual: "aac"
  },
  {
    title: "Red Clay Bricks",
    subtitle: "Traditional brick businesses",
    materials: "Clay • Water • Sand • Kiln Fuel",
    sizes: "Standard, modular & local custom sizes",
    support: "Business operations support",
    icon: Factory,
    visual: "clay"
  }
] as const;

function ProductVisual({ type }: { type: (typeof supportedPlants)[number]["visual"] }) {
  if (type === "hollow") {
    return (
      <div className="flex h-full items-end justify-center gap-2 px-5 pb-5">
        {[0, 1, 2].map((item) => (
          <div key={item} className="relative h-20 w-24 rounded-lg border border-slate-400/50 bg-gradient-to-br from-slate-200 to-slate-400 shadow-lg">
            <div className="absolute inset-x-3 top-3 grid grid-cols-2 gap-2">
              <span className="h-10 rounded-md bg-slate-600/70 shadow-inner" />
              <span className="h-10 rounded-md bg-slate-600/70 shadow-inner" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (type === "paver") {
    return (
      <div className="grid h-full grid-cols-4 content-end gap-2 px-6 pb-5">
        {Array.from({ length: 12 }).map((_, index) => (
          <span
            key={index}
            className={`h-9 rotate-45 rounded-[7px] border shadow-sm ${
              index % 3 === 0
                ? "border-orange-300 bg-orange-400"
                : index % 3 === 1
                  ? "border-slate-300 bg-slate-400"
                  : "border-amber-300 bg-amber-400"
            }`}
          />
        ))}
      </div>
    );
  }

  if (type === "aac") {
    return (
      <div className="flex h-full items-end justify-center px-5 pb-5">
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/30 p-2 shadow-xl backdrop-blur-sm">
          {Array.from({ length: 9 }).map((_, index) => (
            <span key={index} className="h-12 w-20 rounded-md border border-slate-200 bg-gradient-to-br from-white to-slate-100 shadow-sm" />
          ))}
        </div>
      </div>
    );
  }

  const brickClass =
    type === "clay"
      ? "border-red-800/25 bg-gradient-to-br from-[#B84D2E] to-[#7A2E1C]"
      : type === "solid"
        ? "border-slate-500/30 bg-gradient-to-br from-slate-300 to-slate-500"
        : "border-slate-300/40 bg-gradient-to-br from-[#E8E5DE] to-[#B7B3A9]";

  return (
    <div className="flex h-full items-end justify-center px-5 pb-5">
      <div className="grid grid-cols-3 gap-1.5 [transform:perspective(500px)_rotateX(5deg)_rotateY(-8deg)]">
        {Array.from({ length: 9 }).map((_, index) => (
          <span key={index} className={`h-10 w-20 rounded-[5px] border shadow-md ${brickClass}`} />
        ))}
      </div>
    </div>
  );
}

function SupportedPlantTypes() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-white py-16 sm:py-20 lg:py-24">
      <div aria-hidden className="absolute -left-28 top-12 h-72 w-72 rounded-full bg-orange-100/55 blur-3xl" />
      <div aria-hidden className="absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-emerald-100/45 blur-3xl" />

      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A] sm:text-sm">
            <Sparkles className="h-4 w-4" />
            Supported plant types
          </div>
          <h2 className="mt-4 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[52px] lg:leading-[1.06]">
            Built for <span className="text-[#E9500E]">brick, block & paver plants.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            BrickOps is built around configurable products, raw materials, sizes and recipes — so your plant can record the products you actually manufacture.
          </p>
        </header>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {supportedPlants.map(({ title, subtitle, materials, sizes, support, icon: Icon, visual }) => {
            const fullSupport = support === "Full BrickOps support";

            return (
              <article
                key={title}
                className="group overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_55px_rgba(15,27,51,0.07)] transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-[0_25px_70px_rgba(15,27,51,0.11)]"
              >
                <div className="relative h-44 overflow-hidden bg-[linear-gradient(145deg,#f8fafc_0%,#eef2f7_52%,#fff7ed_100%)]">
                  <div aria-hidden className="absolute inset-0 opacity-50 [background-image:radial-gradient(circle,rgba(15,27,51,0.08)_1px,transparent_1.2px)] [background-size:20px_20px]" />
                  <ProductVisual type={visual} />
                  <span className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/70 bg-white/85 text-[#E9500E] shadow-sm backdrop-blur">
                    <Icon className="h-5 w-5" />
                  </span>
                  {fullSupport ? (
                    <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/95 px-3 py-1.5 text-xs font-bold text-emerald-800 shadow-sm backdrop-blur">
                      <Check className="h-3.5 w-3.5" /> Full support
                    </span>
                  ) : (
                    <span className="absolute right-4 top-4 rounded-full border border-blue-200 bg-blue-50/95 px-3 py-1.5 text-xs font-bold text-blue-800 shadow-sm backdrop-blur">
                      Business operations
                    </span>
                  )}
                </div>

                <div className="p-5 sm:p-6">
                  <h3 className="text-xl font-bold tracking-tight text-[#0F1B33]">{title}</h3>
                  <p className="mt-1 text-sm font-medium text-slate-500">{subtitle}</p>

                  <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Common materials</p>
                      <p className="mt-1.5 text-sm font-semibold leading-6 text-slate-700">{materials}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Common sizes</p>
                      <p className="mt-1.5 text-sm font-semibold leading-6 text-slate-700">{sizes}</p>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-7 overflow-hidden rounded-[28px] border border-orange-200 bg-[linear-gradient(120deg,#fff7ed_0%,#ffffff_48%,#f0fdf4_100%)] p-5 shadow-[0_18px_50px_rgba(15,27,51,0.05)] sm:p-7 lg:flex lg:items-center lg:justify-between lg:gap-8">
          <div className="max-w-4xl">
            <p className="text-lg font-bold text-[#0F1B33] sm:text-xl">Different material, recipe or size? No problem.</p>
            <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              Configure your own finished products, raw materials, sizes and production recipes in BrickOps instead of being limited to a fixed brick catalogue.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 lg:mt-0 lg:max-w-sm lg:justify-end">
            {["Custom products", "Custom sizes", "Custom materials", "Custom recipes"].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm">
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                {item}
              </span>
            ))}
          </div>
        </div>

        <p className="mx-auto mt-5 max-w-4xl text-center text-xs leading-5 text-slate-500 sm:text-sm">
          AAC and traditional red-clay brick plants can use BrickOps for business operations such as materials, stock, sales, accounts, labour, expenses and reporting. Their specialised autoclave or kiln production stages are not represented as full manufacturing workflows.
        </p>
      </div>
    </section>
  );
}

export function PublicHomepage() {
  const structuredData = getHomepageStructuredData();

  return (
    <PublicSiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <main className="overflow-hidden bg-white">
        <PremiumHero />
        <PlantProblemSolution />
        <SupportedPlantTypes />
        <EverydayOperations />
        <PremiumHowItWorks />
        <RecordTrust />
        <HomepageClosingSections />
      </main>
    </PublicSiteShell>
  );
}
