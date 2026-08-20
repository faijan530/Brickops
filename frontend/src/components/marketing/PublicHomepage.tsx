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
    subtitle: "Primary BrickOps use case",
    materials: "Fly Ash • Stone Dust • Cement/Lime • Gypsum",
    sizes: "9×4×3 inch, 190×90×90 mm & custom sizes",
    support: "best",
    icon: BrickWall,
    visual: "brick",
    image: "/marketing/products/fly-ash-bricks.jpg",
    imageAlt: "Stack of light-grey fly-ash bricks at a brick manufacturing yard"
  },
  {
    title: "Solid Concrete Blocks",
    subtitle: "Compatible with the core production flow",
    materials: "Cement • Sand • Stone Dust • Aggregate",
    sizes: "4 inch • 6 inch • 8 inch & custom sizes",
    support: "core",
    icon: Box,
    visual: "solid",
    image: "/marketing/products/solid-concrete-blocks.jpg",
    imageAlt: "Stack of solid grey concrete blocks at a manufacturing yard"
  },
  {
    title: "Hollow Blocks",
    subtitle: "Compatible with the core production flow",
    materials: "Cement • Sand • Stone Dust • Aggregate",
    sizes: "4 inch • 6 inch • 8 inch & custom sizes",
    support: "core",
    icon: Blocks,
    visual: "hollow",
    image: "/marketing/products/hollow-blocks.png",
    imageAlt: "Stack of grey hollow concrete blocks with visible cavities"
  },
  {
    title: "Paver & Interlocking Blocks",
    subtitle: "Core single-recipe workflows supported",
    materials: "Cement • Stone Dust • Aggregate • Pigment",
    sizes: "60 mm • 80 mm • 100 mm & custom variants",
    support: "core",
    icon: Shapes,
    visual: "paver",
    image: "/marketing/products/paver-interlocking-blocks.png",
    imageAlt: "Real concrete paver and interlocking blocks in multiple shapes and colours"
  },
  {
    title: "AAC Blocks",
    subtitle: "Business operations supported",
    materials: "Fly Ash/Silica • Cement • Lime • Gypsum",
    sizes: "75–250 mm thickness & custom sizes",
    support: "business",
    icon: Layers3,
    visual: "aac",
    image: "/marketing/products/aac-blocks.png",
    imageAlt: "Stack of pale AAC blocks in an industrial storage yard"
  },
  {
    title: "Red Clay Bricks",
    subtitle: "Business operations supported",
    materials: "Clay • Water • Sand • Kiln Fuel",
    sizes: "Standard, modular & local custom sizes",
    support: "business",
    icon: Factory,
    visual: "clay",
    image: "/marketing/products/red-clay-bricks.jpg",
    imageAlt: "Stack of traditional red clay bricks at a brick yard"
  }
] as const;

const bestFitPlant = supportedPlants.find((plant) => plant.support === "best")!;
const coreSupportedPlants = supportedPlants.filter((plant) => plant.support === "core");
const businessSupportedPlants = supportedPlants.filter((plant) => plant.support === "business");

type SupportedPlant = (typeof supportedPlants)[number];

function ProductVisual({ type }: { type: SupportedPlant["visual"] }) {
  if (type === "hollow") {
    return (
      <div aria-hidden className="grid h-full grid-cols-3 items-end gap-2 px-5 pb-5">
        {[0, 1, 2].map((item) => (
          <div key={item} className="relative h-20 min-w-0 rounded-lg border border-slate-400/50 bg-gradient-to-br from-slate-200 to-slate-400 shadow-lg">
            <div className="absolute inset-x-2 top-3 grid grid-cols-2 gap-1.5 sm:inset-x-3 sm:gap-2">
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
      <div aria-hidden className="grid h-full grid-cols-4 content-end gap-2 px-7 pb-6">
        {Array.from({ length: 12 }).map((_, index) => (
          <span
            key={index}
            className={`h-8 rotate-45 rounded-[7px] border shadow-sm sm:h-9 ${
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
      <div aria-hidden className="flex h-full items-end justify-center px-5 pb-5">
        <div className="grid w-full max-w-[270px] grid-cols-3 gap-1.5 rounded-2xl bg-white/30 p-2 shadow-xl backdrop-blur-sm">
          {Array.from({ length: 9 }).map((_, index) => (
            <span key={index} className="h-11 min-w-0 rounded-md border border-slate-200 bg-gradient-to-br from-white to-slate-100 shadow-sm sm:h-12" />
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
    <div aria-hidden className="flex h-full items-end justify-center px-5 pb-5">
      <div className="grid w-full max-w-[270px] grid-cols-3 gap-1.5 [transform:perspective(500px)_rotateX(5deg)_rotateY(-8deg)]">
        {Array.from({ length: 9 }).map((_, index) => (
          <span key={index} className={`h-10 min-w-0 rounded-[5px] border shadow-md ${brickClass}`} />
        ))}
      </div>
    </div>
  );
}

function PlantCard({ plant, wide = false }: { plant: SupportedPlant; wide?: boolean }) {
  const { title, subtitle, materials, sizes, support, icon: Icon, visual, image, imageAlt } = plant;
  const isBestFit = support === "best";
  const isCore = support === "core";

  const statusClass = isBestFit
    ? "border-orange-200 bg-orange-50/95 text-orange-800"
    : isCore
      ? "border-emerald-200 bg-emerald-50/95 text-emerald-800"
      : "border-blue-200 bg-blue-50/95 text-blue-800";

  const statusLabel = isBestFit ? "Best fit" : isCore ? "Core workflow" : "Business operations";

  return (
    <article
      className={`group overflow-hidden rounded-[26px] border bg-white transition hover:-translate-y-1 hover:shadow-[0_24px_64px_rgba(15,27,51,0.11)] sm:rounded-[28px] ${
        isBestFit
          ? "border-orange-300 shadow-[0_20px_60px_rgba(233,80,14,0.12)] ring-1 ring-orange-100"
          : "border-slate-200 shadow-[0_16px_48px_rgba(15,27,51,0.065)] hover:border-orange-200"
      } ${wide ? "lg:grid lg:grid-cols-[0.9fr_1.1fr]" : ""}`}
    >
      <div className={`relative overflow-hidden bg-[linear-gradient(145deg,#f8fafc_0%,#eef2f7_52%,#fff7ed_100%)] ${wide ? "h-44 lg:h-full lg:min-h-[250px]" : "h-40 sm:h-44"}`}>
        <div aria-hidden className="absolute inset-0 opacity-45 [background-image:radial-gradient(circle,rgba(15,27,51,0.08)_1px,transparent_1.2px)] [background-size:20px_20px]" />
        <ProductVisual type={visual} />
        <img
          src={image}
          alt={imageAlt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.025]"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-slate-950/10 via-transparent to-white/5" />
        <span className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/70 bg-white/90 text-[#E9500E] shadow-sm backdrop-blur">
          <Icon className="h-5 w-5" />
        </span>
        <span className={`absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-sm backdrop-blur sm:text-xs ${statusClass}`}>
          {isBestFit || isCore ? <Check className="h-3.5 w-3.5" /> : null}
          {statusLabel}
        </span>
      </div>

      <div className="p-5 sm:p-6">
        <h3 className="text-xl font-bold tracking-tight text-[#0F1B33]">{title}</h3>
        <p className="mt-1 text-sm font-medium text-slate-500">{subtitle}</p>

        <div className="mt-4 space-y-3.5 border-t border-slate-100 pt-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 sm:text-[11px]">Common materials</p>
            <p className="mt-1.5 text-sm font-semibold leading-6 text-slate-700">{materials}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 sm:text-[11px]">Common sizes</p>
            <p className="mt-1.5 text-sm font-semibold leading-6 text-slate-700">{sizes}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

function SupportedPlantTypes() {
  return (
    <section id="supported-plants" className="relative overflow-hidden border-b border-slate-200 bg-white py-16 sm:py-20 lg:py-24">
      <div aria-hidden className="absolute -left-28 top-12 h-72 w-72 rounded-full bg-orange-100/55 blur-3xl" />
      <div aria-hidden className="absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-emerald-100/45 blur-3xl" />

      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-4 py-2 text-xs font-bold tracking-[0.08em] text-[#D9470A] sm:text-sm">
            <Sparkles className="h-4 w-4" />
            Aap kya manufacture karte hain?
          </div>
          <h2 className="mt-4 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[52px] lg:leading-[1.06]">
            Built for fly-ash bricks. <span className="text-[#E9500E]">Flexible for blocks & pavers.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Your product size, raw-material mix and recipe can be configured — while BrickOps keeps production, stock, sales, dues, labour and expenses connected.
          </p>
        </header>

        <div className="mt-10 flex items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D9470A]">Best fit</p>
            <h3 className="mt-1 text-xl font-bold text-[#0F1B33] sm:text-2xl">Fly-ash brick plants</h3>
          </div>
          <span className="hidden rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800 sm:inline-flex">
            Full BrickOps workflow
          </span>
        </div>

        <div className="mx-auto mt-5 max-w-5xl">
          <PlantCard plant={bestFitPlant} wide />
        </div>

        <div className="mt-10 flex items-end justify-between gap-4 border-b border-slate-200 pb-4 sm:mt-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">Also works well for</p>
            <h3 className="mt-1 text-xl font-bold text-[#0F1B33] sm:text-2xl">Concrete blocks, hollow blocks & pavers</h3>
            <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">The core size/variant, material-recipe, production, stock, sales and account flows can be used for these products. Specialised multi-stage manufacturing is not implied.</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {coreSupportedPlants.map((plant) => (
            <PlantCard key={plant.title} plant={plant} />
          ))}
        </div>

        <div className="mt-10 flex items-end justify-between gap-4 border-b border-slate-200 pb-4 sm:mt-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Business operations support</p>
            <h3 className="mt-1 text-xl font-bold text-[#0F1B33] sm:text-2xl">AAC & traditional red-clay brick businesses</h3>
            <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">Useful for materials, stock, sales, accounts, labour, expenses and reporting. AAC autoclave and red-clay kiln stages are not full manufacturing workflows in BrickOps today.</p>
          </div>
        </div>

        <div className="mx-auto mt-5 grid max-w-5xl gap-4 lg:grid-cols-2 lg:gap-5">
          {businessSupportedPlants.map((plant) => (
            <PlantCard key={plant.title} plant={plant} wide />
          ))}
        </div>

        <div className="mt-8 overflow-hidden rounded-[28px] border border-orange-200 bg-[linear-gradient(120deg,#fff7ed_0%,#ffffff_48%,#f0fdf4_100%)] p-5 shadow-[0_18px_50px_rgba(15,27,51,0.05)] sm:p-7 lg:flex lg:items-center lg:justify-between lg:gap-8">
          <div className="max-w-4xl">
            <p className="text-lg font-bold text-[#0F1B33] sm:text-xl">Aapka material mix ya size alag hai? <span className="text-[#E9500E]">No problem.</span></p>
            <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              BrickOps mein apni size/variant, raw materials aur production recipe configure karein — fixed material mix ki limitation ke bina.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 lg:mt-0 lg:max-w-sm lg:justify-end">
            {["Custom size / variant", "Custom materials", "Custom recipe", "Plant-wise stock"].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-sm">
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                {item}
              </span>
            ))}
          </div>
        </div>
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
