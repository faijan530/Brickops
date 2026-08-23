"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  ChevronRight,
  Factory,
  HandCoins,
  ReceiptIndianRupee,
  UsersRound,
  WalletCards,
  type LucideIcon
} from "lucide-react";
import type { PublicFeature } from "@/modules/marketing/public-content";
import { publicFeatureBySlug } from "@/modules/marketing/public-content";

interface RelatedFeatureTheme {
  icon: LucideIcon;
  iconBg: string;
  iconBorder: string;
  iconColor: string;
  circleBg: string;
  circleColor: string;
}

const RELATED_THEMES: Record<string, RelatedFeatureTheme> = {
  "production-management": {
    icon: Factory,
    iconBg: "bg-[#FFF3EA]",
    iconBorder: "border-[#FFE4D3]",
    iconColor: "text-[#E9500E]",
    circleBg: "bg-[#FFF3EA]",
    circleColor: "text-[#E9500E]"
  },
  "inventory-management": {
    icon: Boxes,
    iconBg: "bg-[#EDFAF3]",
    iconBorder: "border-[#CEF2DE]",
    iconColor: "text-[#059669]",
    circleBg: "bg-[#EDFAF3]",
    circleColor: "text-[#059669]"
  },
  "sales-and-billing": {
    icon: WalletCards,
    iconBg: "bg-[#EDF5FF]",
    iconBorder: "border-[#D0E2FF]",
    iconColor: "text-[#2563EB]",
    circleBg: "bg-[#EDF5FF]",
    circleColor: "text-[#2563EB]"
  },
  "customer-vendor-ledgers": {
    icon: HandCoins,
    iconBg: "bg-[#F5EEFD]",
    iconBorder: "border-[#E8D4FB]",
    iconColor: "text-[#9333EA]",
    circleBg: "bg-[#F5EEFD]",
    circleColor: "text-[#9333EA]"
  },
  "labour-management": {
    icon: UsersRound,
    iconBg: "bg-[#FEF8EC]",
    iconBorder: "border-[#FCE6BD]",
    iconColor: "text-[#D97706]",
    circleBg: "bg-[#FEF8EC]",
    circleColor: "text-[#D97706]"
  },
  "expense-management": {
    icon: ReceiptIndianRupee,
    iconBg: "bg-[#EDFBFB]",
    iconBorder: "border-[#CCEFEF]",
    iconColor: "text-[#0D9488]",
    circleBg: "bg-[#EDFBFB]",
    circleColor: "text-[#0D9488]"
  },
  "reports-dashboard": {
    icon: BarChart3,
    iconBg: "bg-[#F0F4FF]",
    iconBorder: "border-[#D9E2FF]",
    iconColor: "text-[#4F46E5]",
    circleBg: "bg-[#F0F4FF]",
    circleColor: "text-[#4F46E5]"
  }
};

const DEFAULT_THEME: RelatedFeatureTheme = {
  icon: Boxes,
  iconBg: "bg-[#FFF3EA]",
  iconBorder: "border-[#FFE4D3]",
  iconColor: "text-[#E9500E]",
  circleBg: "bg-[#FFF3EA]",
  circleColor: "text-[#E9500E]"
};

export interface RelatedWorkflowsSectionProps {
  feature?: PublicFeature;
  relatedFeatures?: PublicFeature[];
  eyebrow?: string;
  heading?: string;
}

export function RelatedWorkflowsSection({
  feature,
  relatedFeatures,
  eyebrow = "RELATED WORKFLOWS",
  heading = "Continue exploring BrickOps."
}: RelatedWorkflowsSectionProps) {
  // Resolve related features from feature.related or prop, filtering out self-reference
  const resolvedList: PublicFeature[] =
    relatedFeatures ??
    (feature?.related ?? [])
      .map((slug) => publicFeatureBySlug[slug])
      .filter((item): item is PublicFeature => Boolean(item && item.slug !== feature?.slug));

  if (!resolvedList.length) {
    return null;
  }

  // Limit to at most 3 cards for balanced desktop layout
  const displayFeatures = resolvedList.slice(0, 3);

  return (
    <section
      id="related-workflows"
      aria-labelledby="related-workflows-heading"
      className="border-t border-slate-200/80 bg-[#FAF9F6] py-10 sm:py-12 lg:py-14 overflow-hidden"
    >
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Section Header with entrance motion */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="flex flex-col items-start"
        >
          <p className="text-xs sm:text-[13px] font-bold uppercase tracking-[0.16em] text-[#E9500E]">
            {eyebrow}
          </p>
          <h2
            id="related-workflows-heading"
            className="mt-2 text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-[-0.03em] text-[#0F1B33] leading-tight"
          >
            {heading}
          </h2>
        </motion.div>

        {/* 3-Column Related Cards Grid */}
        <div className="mt-6 sm:mt-8 grid grid-cols-1 gap-4.5 md:grid-cols-2 lg:grid-cols-3 sm:gap-5 lg:gap-6">
          {displayFeatures.map((item, index) => {
            const theme = RELATED_THEMES[item.slug] ?? DEFAULT_THEME;
            const Icon = theme.icon;

            return (
              <motion.div
                key={item.slug}
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: 0.35,
                  delay: Math.min(0.04 + index * 0.04, 0.25),
                  ease: "easeOut"
                }}
                whileHover={{ y: -3, transition: { duration: 0.16 } }}
                whileTap={{ scale: 0.99 }}
                className="h-full"
              >
                <Link
                  href={`/features/${item.slug}`}
                  className="group flex h-full flex-col justify-between rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_2px_8px_rgba(15,27,51,0.02)] transition-all duration-200 hover:border-slate-300 hover:shadow-[0_8px_24px_rgba(15,27,51,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 min-h-[190px] sm:min-h-[210px]"
                >
                  <div>
                    {/* Top Row: Icon on left, Circular arrow on right */}
                    <div className="flex items-center justify-between">
                      {/* Feature Icon Container */}
                      <div
                        className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-lg sm:rounded-xl border ${theme.iconBg} ${theme.iconBorder} ${theme.iconColor} transition-transform duration-200 group-hover:scale-105`}
                      >
                        <Icon className="h-5 w-5 stroke-[1.8]" aria-hidden="true" />
                      </div>

                      {/* Top-Right Circular Directional Indicator */}
                      <div
                        aria-hidden="true"
                        className={`flex h-7 w-7 sm:h-7.5 sm:w-7.5 items-center justify-center rounded-full ${theme.circleBg} ${theme.circleColor} transition-transform duration-200 group-hover:translate-x-0.5`}
                      >
                        <ChevronRight className="h-3.5 w-3.5 stroke-[2.5]" />
                      </div>
                    </div>

                    {/* Feature Title */}
                    <h3 className="mt-4 sm:mt-4.5 text-[16.5px] sm:text-[17.5px] font-bold tracking-[-0.02em] text-[#0F1B33]">
                      {item.eyebrow}
                    </h3>

                    {/* Feature Description */}
                    <p className="mt-1.5 text-xs sm:text-[13.5px] leading-relaxed text-slate-500">
                      {item.description}
                    </p>
                  </div>

                  {/* Explore Action */}
                  <div className="mt-4 sm:mt-5 pt-1">
                    <span className="inline-flex items-center text-xs sm:text-[13.5px] font-bold text-[#E9500E] transition-colors duration-150 group-hover:text-[#D9470A]">
                      Explore
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default RelatedWorkflowsSection;
