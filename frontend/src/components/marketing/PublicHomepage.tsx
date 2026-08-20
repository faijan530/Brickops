"use client";

import { useState } from "react";
import {
  Blocks,
  Box,
  BrickWall,
  Check,
  CheckCircle2,
  Factory,
  Layers3,
  Shapes,
  Sparkles,
  Zap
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
    id: "fly-ash",
    title: "Fly Ash Bricks",
    subtitle: "Primary BrickOps ERP use case",
    materials: ["Fly Ash", "Stone Dust", "Cement / Lime", "Gypsum"],
    sizes: "9×4×3 in, 190×90×90 mm & custom",
    support: "best",
    badge: "Best fit • Full workflow",
    icon: BrickWall,
    image: "/marketing/products/fly-ash-bricks.jpg",
    imageAlt: "Stack of light-grey fly-ash bricks at a manufacturing yard"
  },
  {
    id: "solid-blocks",
    title: "Solid Concrete Blocks",
    subtitle: "Compatible with core production flow",
    materials: ["Cement", "Sand", "Stone Dust", "Aggregate"],
    sizes: "4 in, 6 in, 8 in & custom sizes",
    support: "core",
    badge: "Core workflow",
    icon: Box,
    image: "/marketing/products/solid-concrete-blocks.jpg",
    imageAlt: "Stack of solid grey concrete blocks at a manufacturing yard"
  },
  {
    id: "hollow-blocks",
    title: "Hollow Blocks",
    subtitle: "Compatible with core production flow",
    materials: ["Cement", "Sand", "Stone Dust", "Aggregate"],
    sizes: "4 in, 6 in, 8 in & custom cavities",
    support: "core",
    badge: "Core workflow",
    icon: Blocks,
    image: "/marketing/products/hollow-blocks.png",
    imageAlt: "Stack of grey hollow concrete blocks with cavities"
  },
  {
    id: "paver-blocks",
    title: "Paver & Interlocking Blocks",
    subtitle: "Single-recipe multi-colour workflows",
    materials: ["Cement", "Stone Dust", "Aggregate", "Pigment"],
    sizes: "60 mm, 80 mm, 100 mm & shapes",
    support: "core",
    badge: "Core workflow",
    icon: Shapes,
    image: "/marketing/products/paver-interlocking-blocks.png",
    imageAlt: "Real concrete paver and interlocking blocks in multiple shapes"
  },
  {
    id: "aac-blocks",
    title: "AAC Blocks",
    subtitle: "Business, inventory & sales operations",
    materials: ["Fly Ash / Silica", "Cement", "Lime", "Gypsum"],
    sizes: "75–250 mm thickness & custom",
    support: "business",
    badge: "Business operations",
    icon: Layers3,
    image: "/marketing/products/aac-blocks.png",
    imageAlt: "Stack of pale precision AAC blocks in storage"
  },
  {
    id: "red-clay",
    title: "Red Clay Bricks",
    subtitle: "Stock, billing & labour management",
    materials: ["Clay", "Water", "Sand", "Kiln Fuel"],
    sizes: "Standard, modular & local sizes",
    support: "business",
    badge: "Business operations",
    icon: Factory,
    image: "/marketing/products/red-clay-bricks.jpg",
    imageAlt: "Stack of traditional red clay bricks at a yard"
  }
] as const;

type PlantItem = (typeof supportedPlants)[number];

const filterTabs = [
  { id: "all", label: "All Products", count: 6 },
  { id: "best", label: "Best Fit (Fly Ash)", count: 1 },
  { id: "core", label: "Blocks & Pavers", count: 3 },
  { id: "business", label: "AAC & Clay", count: 2 }
] as const;

function ModernPlantCard({ plant }: { plant: PlantItem }) {
  const { title, subtitle, materials, sizes, support, badge, icon: Icon, image, imageAlt } = plant;
  const isBestFit = support === "best";
  const isCore = support === "core";

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-1.5 ${
        isBestFit
          ? "border-orange-300/90 bg-gradient-to-b from-orange-50/40 via-white to-white shadow-[0_8px_30px_rgba(233,80,14,0.09)] hover:border-[#E9500E] hover:shadow-[0_20px_48px_rgba(233,80,14,0.18)] ring-1 ring-orange-200/60"
          : "border-slate-200/90 bg-white shadow-[0_4px_20px_rgba(15,27,51,0.04)] hover:border-slate-300 hover:shadow-[0_20px_40px_rgba(15,27,51,0.09)]"
      }`}
    >
      {/* Visual Image Header */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={image}
          alt={imageAlt}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent"
        />

        {/* Floating Icon */}
        <div className="absolute left-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-xl border border-white/40 bg-white/90 text-[#E9500E] shadow-sm backdrop-blur-md transition group-hover:scale-105">
          <Icon className="h-4.5 w-4.5" />
        </div>

        {/* Floating Category Badge */}
        <div className="absolute right-3.5 top-3.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md ${
              isBestFit
                ? "border border-orange-400/40 bg-[#E9500E] text-white"
                : isCore
                  ? "border border-emerald-300/40 bg-emerald-700/90 text-white"
                  : "border border-slate-300/40 bg-slate-900/85 text-slate-100"
            }`}
          >
            {isBestFit ? <Sparkles className="h-3 w-3" /> : isCore ? <Check className="h-3 w-3" /> : null}
            {badge}
          </span>
        </div>

        {/* Title overlay on bottom edge for seamless integration */}
        <div className="absolute inset-x-3.5 bottom-3 text-white">
          <h3 className="text-lg font-bold tracking-tight text-white drop-shadow-sm sm:text-xl">
            {title}
          </h3>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <p className="text-xs font-medium text-slate-500 sm:text-[13px]">
            {subtitle}
          </p>

          {/* Compact Materials Chips */}
          <div className="mt-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Raw Materials
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {materials.map((mat) => (
                <span
                  key={mat}
                  className="inline-flex items-center rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                >
                  {mat}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Compact Sizes Spec */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Sizes
            </span>
            <span className="truncate font-semibold text-slate-700">
              {sizes}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

function SupportedPlantTypes() {
  const [activeTab, setActiveTab] = useState<string>("all");

  const filteredPlants =
    activeTab === "all"
      ? supportedPlants
      : supportedPlants.filter((plant) => plant.support === activeTab);

  return (
    <section id="supported-plants" className="relative overflow-hidden border-b border-slate-200 bg-slate-50/50 py-12 sm:py-16 lg:py-20">
      <div aria-hidden className="absolute -left-28 top-12 h-64 w-64 rounded-full bg-orange-100/50 blur-3xl" />
      <div aria-hidden className="absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-emerald-100/40 blur-3xl" />

      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <header className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200/80 bg-orange-50 px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#D9470A]">
            <Sparkles className="h-3.5 w-3.5 text-[#E9500E]" />
            Aap kya manufacture karte hain?
          </div>
          <h2 className="mt-3 text-2xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-3xl lg:text-4xl">
            Built for fly-ash bricks. <span className="text-[#E9500E]">Flexible for blocks & pavers.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Configure custom sizes, raw-material recipes and production batches — while BrickOps connects plant stock, sales, labour and dues automatically.
          </p>
        </header>

        {/* Sleek Interactive Category Filter Tabs */}
        <div className="mt-8 flex justify-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-sm">
            {filterTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all sm:text-sm ${
                    isActive
                      ? "bg-[#0F1B33] text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Unified 6-Card Responsive Grid */}
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {filteredPlants.map((plant) => (
            <ModernPlantCard key={plant.id} plant={plant} />
          ))}
        </div>

        {/* Sleek Compact Customization Banner */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-orange-200/80 bg-gradient-to-r from-orange-50/80 via-white to-emerald-50/60 p-4 shadow-sm sm:p-5 lg:flex lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white shadow-sm">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0F1B33] sm:text-base">
                Aapka material mix ya size alag hai? <span className="text-[#E9500E]">No problem.</span>
              </p>
              <p className="text-xs text-slate-600 sm:text-sm">
                Apni custom size, raw materials aur formula recipe configure karein — fixed material mix ki limitation ke bina.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 lg:mt-0 lg:shrink-0">
            {["Custom size & variants", "Flexible materials", "Custom recipe", "Multi-plant stock"].map((feature) => (
              <span
                key={feature}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-xs"
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                {feature}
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
