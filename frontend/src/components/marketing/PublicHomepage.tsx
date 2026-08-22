"use client";

import { forwardRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Blocks,
  Box,
  BrickWall,
  Check,
  CheckCircle2,
  ChevronDown,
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
    subtitle: "High-volume automated production",
    materials: ["Fly Ash", "Stone Dust", "Cement / Lime", "Gypsum"],
    sizes: "9×4×3 in, 190×90×90 mm & custom",
    support: "best",
    badge: "Full workflow",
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
  { id: "best", label: "Fly Ash Bricks", count: 1 },
  { id: "core", label: "Blocks & Pavers", count: 3 },
  { id: "business", label: "AAC & Clay", count: 2 }
] as const;

const ModernPlantCard = forwardRef<
  HTMLElement,
  { plant: PlantItem; index: number }
>(function ModernPlantCard({ plant, index }, ref) {
  const { title, subtitle, materials, sizes, support, badge, icon: Icon, image, imageAlt } = plant;
  const isBestFit = support === "best";
  const isCore = support === "core";

  return (
    <motion.article
      ref={ref}
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, delay: index * 0.05, ease: "easeOut" }}
      whileHover={{ y: -4 }}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-[0_4px_20px_rgba(15,27,51,0.04)] transition-all duration-300 ${
        isBestFit
          ? "border-orange-200/90 shadow-[0_4px_20px_rgba(233,80,14,0.06)] hover:border-orange-300 hover:shadow-[0_16px_36px_rgba(233,80,14,0.12)]"
          : "border-slate-200/90 shadow-[0_4px_20px_rgba(15,27,51,0.04)] hover:border-slate-300 hover:shadow-[0_16px_36px_rgba(15,27,51,0.08)]"
      }`}
    >
      {/* 1. Header (Padded with flexible min-height for image alignment) */}
      <div className="flex min-h-[68px] sm:min-h-[72px] items-center justify-between gap-2.5 px-3.5 py-3 sm:px-5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-200/60 bg-orange-50/80 text-[#E9500E] shadow-xs">
            <Icon className="h-4.5 w-4.5" />
          </div>
          <h3 className="text-sm font-bold tracking-tight text-[#0F1B33] transition-colors group-hover:text-[#E9500E] sm:text-base leading-snug line-clamp-2">
            {title}
          </h3>
        </div>

        <div className="shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ${
              isBestFit
                ? "border border-orange-200/80 bg-orange-50/90 text-[#D9470A]"
                : isCore
                  ? "border border-emerald-200/80 bg-emerald-50/90 text-emerald-700"
                  : "border border-slate-200/80 bg-slate-50/90 text-slate-600"
            }`}
          >
            {isBestFit ? (
              <Sparkles className="h-3 w-3 text-[#E9500E]" />
            ) : isCore ? (
              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
            ) : null}
            {badge}
          </span>
        </div>
      </div>

      {/* 2. Full-Width Image Header */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 border-y border-slate-100">
        <img
          src={image}
          alt={imageAlt}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      {/* 3. Card Body Content (Padded) */}
      <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-5 pt-3.5">
        <div>
          {/* Subtitle */}
          <p className="text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
            {subtitle}
          </p>

          {/* Raw Materials Section */}
          <div className="mt-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E9500E]">
              Raw Materials
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {materials.map((mat) => (
                <span
                  key={mat}
                  className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    isBestFit
                      ? "border-orange-200/60 bg-orange-50/60 text-slate-700"
                      : isCore
                        ? "border-emerald-200/60 bg-emerald-50/60 text-slate-700"
                        : "border-slate-200/70 bg-slate-50 text-slate-700"
                  }`}
                >
                  {mat}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Sizes Section with Top Divider (No truncation, soft wrapping) */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E9500E]">
              Sizes
            </span>
            <span className="mt-0.5 block text-xs font-semibold text-slate-800 leading-snug break-words">
              {sizes}
            </span>
          </div>
        </div>
      </div>
    </motion.article>
  );
});

ModernPlantCard.displayName = "ModernPlantCard";

function SupportedPlantTypes() {
  const [activeTab, setActiveTab] = useState<string>("all");
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const filteredPlants =
    activeTab === "all"
      ? supportedPlants
      : supportedPlants.filter((plant) => plant.support === activeTab);

  const visiblePlants = isExpanded ? filteredPlants : filteredPlants.slice(0, 3);
  const hasMoreProducts = filteredPlants.length > 3;

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setIsExpanded(false);
  };

  return (
    <section id="supported-plants" className="relative overflow-hidden border-b border-slate-200 bg-slate-50/50 py-10 sm:py-16 lg:py-20">
      <div aria-hidden className="absolute -left-28 top-12 h-64 w-64 rounded-full bg-orange-100/50 blur-3xl" />
      <div aria-hidden className="absolute -right-20 bottom-0 h-64 w-64 rounded-full bg-emerald-100/40 blur-3xl" />

      <div className="relative mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <header className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200/80 bg-orange-50 px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#D9470A]">
            <Sparkles className="h-3.5 w-3.5 text-[#E9500E]" />
            What do you manufacture?
          </div>
          <h2 className="mt-3.5 text-[22px] xs:text-2xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-3xl lg:text-[38px]">
            Built for all brick types. <span className="text-[#E9500E]">Flexible for blocks &amp; pavers.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            Configure custom sizes, raw-material recipes and production batches — while BrickOps connects plant stock, sales, labour and dues automatically.
          </p>
        </header>

        {/* Segmented Category Filter Navigation */}
        <div className="mt-6 sm:mt-7 flex justify-center">
          <div className="inline-flex max-w-full items-center justify-start gap-1 sm:gap-1.5 overflow-x-auto rounded-full border border-slate-200/90 bg-white p-1.5 shadow-sm scrollbar-none sm:justify-center">
            {filterTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-all sm:px-4 sm:py-2 sm:text-sm ${
                    isActive
                      ? "bg-[#0F1B33] text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-[#0F1B33]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[10.5px] sm:text-[11px] font-bold ${
                      isActive
                        ? "bg-[#E9500E] text-white"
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

        {/* Product Cards Responsive Grid */}
        <div className="mt-8">
          <motion.div
            layout
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            <AnimatePresence mode="popLayout">
              {visiblePlants.map((plant, idx) => (
                <ModernPlantCard key={plant.id} plant={plant} index={idx} />
              ))}
            </AnimatePresence>
          </motion.div>

          {/* Show More / Show Less Button */}
          {hasMoreProducts && (
            <div className="mt-8 flex justify-center sm:mt-10">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => {
                  if (isExpanded) {
                    setIsExpanded(false);
                    const section = document.getElementById("supported-plants");
                    if (section) {
                      const rect = section.getBoundingClientRect();
                      if (rect.top < 0) {
                        section.scrollIntoView({ behavior: "smooth" });
                      }
                    }
                  } else {
                    setIsExpanded(true);
                  }
                }}
                aria-expanded={isExpanded}
                aria-label={isExpanded ? "Collapse product list" : "Expand product list to show all products"}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#E9500E] bg-white px-6 text-sm font-bold text-[#E9500E] shadow-sm transition-all hover:bg-orange-50/60 focus:outline-none focus:ring-2 focus:ring-[#E9500E] focus:ring-offset-2 sm:w-auto min-w-[200px]"
              >
                <span>{isExpanded ? "Show less" : "Show more products"}</span>
                <motion.div
                  animate={{ rotate: isExpanded ? 180 : 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                >
                  <ChevronDown className="h-4 w-4 text-[#E9500E]" />
                </motion.div>
              </motion.button>
            </div>
          )}
        </div>

        {/* Customization Banner */}
        <div className="mt-8 sm:mt-10 overflow-hidden rounded-2xl border border-orange-200/90 bg-gradient-to-r from-orange-50/90 via-white to-emerald-50/70 p-4 sm:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-5">
          {/* Left: Icon + Text */}
          <div className="flex items-start gap-3 sm:gap-3.5">
            <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-[#E9500E] text-white shadow-xs mt-0.5">
              <Zap className="h-5 w-5 fill-white/20" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-[#0F1B33] leading-snug">
                Aapka material mix ya size alag hai? <span className="text-[#E9500E]">No problem.</span>
              </h4>
              <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-slate-600">
                Apni custom size, raw materials aur formula recipe configure karein — fixed material mix ki limitation ke bina.
              </p>
            </div>
          </div>

          {/* Right: Feature Badges (Balanced 2x2 Grid on Mobile, Flex on Tablet/Desktop) */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 lg:shrink-0 pt-3 border-t border-slate-200/60 lg:border-t-0 lg:pt-0">
            {["Custom size & variants", "Flexible materials", "Custom recipe", "Multi-plant stock"].map((feature) => (
              <div
                key={feature}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-2.5 py-1.5 sm:px-3 text-[11px] sm:text-xs font-bold text-slate-700 shadow-2xs whitespace-nowrap justify-center sm:justify-start"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>{feature}</span>
              </div>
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
