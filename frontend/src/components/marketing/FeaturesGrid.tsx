"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  ChevronDown,
  ChevronUp,
  Factory,
  FileText,
  IndianRupee,
  UsersRound,
  Wallet,
  type LucideIcon
} from "lucide-react";
import { publicFeatures } from "@/modules/marketing/public-content";

interface FeatureTheme {
  icon: LucideIcon;
  containerBg: string;
  containerBorder: string;
  iconColor: string;
  numberColor: string;
  bulletBg: string;
}

const FEATURE_THEMES: Record<string, FeatureTheme> = {
  "production-management": {
    icon: Factory,
    containerBg: "bg-[#FFF3EA]",
    containerBorder: "border-[#FFE4D3]",
    iconColor: "text-[#E9500E]",
    numberColor: "text-[#E9500E]",
    bulletBg: "bg-[#E9500E]"
  },
  "inventory-management": {
    icon: Boxes,
    containerBg: "bg-[#EDFAF3]",
    containerBorder: "border-[#CEF2DE]",
    iconColor: "text-[#059669]",
    numberColor: "text-[#059669]",
    bulletBg: "bg-[#059669]"
  },
  "sales-and-billing": {
    icon: FileText,
    containerBg: "bg-[#EDF5FF]",
    containerBorder: "border-[#D0E2FF]",
    iconColor: "text-[#2563EB]",
    numberColor: "text-[#2563EB]",
    bulletBg: "bg-[#2563EB]"
  },
  "customer-vendor-ledgers": {
    icon: IndianRupee,
    containerBg: "bg-[#F5EEFD]",
    containerBorder: "border-[#E8D4FB]",
    iconColor: "text-[#9333EA]",
    numberColor: "text-[#9333EA]",
    bulletBg: "bg-[#9333EA]"
  },
  "labour-management": {
    icon: UsersRound,
    containerBg: "bg-[#FEF8EC]",
    containerBorder: "border-[#FCE6BD]",
    iconColor: "text-[#D97706]",
    numberColor: "text-[#D97706]",
    bulletBg: "bg-[#D97706]"
  },
  "expense-management": {
    icon: Wallet,
    containerBg: "bg-[#EDFBFB]",
    containerBorder: "border-[#CCEFEF]",
    iconColor: "text-[#0D9488]",
    numberColor: "text-[#0D9488]",
    bulletBg: "bg-[#0D9488]"
  },
  "reports-dashboard": {
    icon: BarChart3,
    containerBg: "bg-[#F0F4FF]",
    containerBorder: "border-[#D9E2FF]",
    iconColor: "text-[#4F46E5]",
    numberColor: "text-[#4F46E5]",
    bulletBg: "bg-[#4F46E5]"
  }
};

const DEFAULT_THEME: FeatureTheme = {
  icon: Boxes,
  containerBg: "bg-[#FFF3EA]",
  containerBorder: "border-[#FFE4D3]",
  iconColor: "text-[#E9500E]",
  numberColor: "text-[#E9500E]",
  bulletBg: "bg-[#E9500E]"
};

const INITIAL_VISIBLE_COUNT = 3;
const ITEMS_PER_STEP = 3;

export function FeaturesGrid() {
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);

  const visibleFeatures = publicFeatures.slice(0, visibleCount);
  const canShowMore = visibleCount < publicFeatures.length;
  const canShowLess = visibleCount > INITIAL_VISIBLE_COUNT;

  const handleShowMore = () => {
    setVisibleCount((prev) => Math.min(prev + ITEMS_PER_STEP, publicFeatures.length));
  };

  const handleShowLess = () => {
    setVisibleCount((prev) => {
      const remainder = prev % ITEMS_PER_STEP;
      const step = remainder !== 0 ? remainder : ITEMS_PER_STEP;
      return Math.max(INITIAL_VISIBLE_COUNT, prev - step);
    });
  };

  return (
    <section id="features-grid" className="relative py-10 sm:py-16 lg:py-20 overflow-hidden">
      <div className="mx-auto w-full max-w-[1200px] px-3.5 xs:px-5 sm:px-6 lg:px-8">
        {/* Section Header with Subtle Scroll Reveal */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="mx-auto flex max-w-[800px] flex-col items-center text-center px-1 sm:px-0"
        >
          <p className="text-center text-[11.5px] xs:text-xs sm:text-[13px] font-bold uppercase tracking-[0.16em] text-[#E9500E]">
            ALL FEATURES
          </p>
          <h2 className="mt-2 xs:mt-2.5 sm:mt-3 text-center text-[24px] xs:text-[28px] sm:text-[34px] lg:text-[38px] font-extrabold tracking-[-0.03em] text-[#0F1B33] leading-[1.18]">
            Everything you need to run your brick plant
          </h2>
          <p className="mt-2.5 sm:mt-3 text-center text-[14px] xs:text-[15px] sm:text-[17px] lg:text-[18px] leading-[1.54] text-slate-600 max-w-[720px]">
            Integrated modules that cover your entire plant operations — from production to profits.
          </p>
        </motion.div>

        {/* Features Grid with Layout Animations */}
        <motion.div
          layout
          className="mt-8 sm:mt-12 lg:mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5 xs:gap-5 sm:gap-6 lg:gap-7"
        >
          <AnimatePresence mode="popLayout">
            {visibleFeatures.map((feature, index) => {
              const theme = FEATURE_THEMES[feature.slug] ?? DEFAULT_THEME;
              const Icon = theme.icon;
              const formattedIndex = String(index + 1).padStart(2, "0");

              return (
                <motion.div
                  key={feature.slug}
                  layout
                  initial={{ opacity: 0, y: 18, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className="h-full"
                >
                  <Link
                    href={`/features/${feature.slug}`}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 xs:p-6 sm:p-7 shadow-[0_2px_12px_rgba(15,27,51,0.03)] transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_12px_32px_rgba(15,27,51,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    <div>
                      {/* Card Header: Icon + Number */}
                      <div className="flex items-start justify-between">
                        <div
                          className={`flex h-11 w-11 xs:h-12 xs:w-12 items-center justify-center rounded-xl border ${theme.containerBg} ${theme.containerBorder} ${theme.iconColor} transition-transform duration-200 group-hover:scale-105`}
                        >
                          <Icon className="h-5 w-5 xs:h-6 xs:w-6 stroke-[1.8]" />
                        </div>
                        <span className={`text-[14px] xs:text-[15px] font-bold ${theme.numberColor}`}>
                          {formattedIndex}
                        </span>
                      </div>

                      {/* Feature Title */}
                      <h3 className="mt-4 xs:mt-5 text-[18px] xs:text-[19.5px] sm:text-[20.5px] font-bold tracking-[-0.02em] text-[#0F1B33]">
                        {feature.eyebrow}
                      </h3>

                      {/* Feature Description */}
                      <p className="mt-2 text-[13px] xs:text-[13.5px] sm:text-[14px] leading-[1.58] text-slate-600">
                        {feature.description}
                      </p>

                      {/* Divider */}
                      <div className="my-4 xs:my-5 h-px w-full bg-slate-100" />

                      {/* Feature Highlights */}
                      <ul className="space-y-2 xs:space-y-2.5">
                        {feature.capabilities.slice(0, 3).map((highlight) => {
                          const label = typeof highlight === "string" ? highlight : highlight.title;
                          return (
                            <li
                              key={label}
                              className="flex items-center gap-2 xs:gap-2.5 text-[12.5px] xs:text-[13px] sm:text-[13.5px] font-medium text-slate-600"
                            >
                              <span className={`h-1.5 w-1.5 flex-none rounded-full ${theme.bulletBg}`} />
                              <span className="leading-snug">{label}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    {/* Explore Workflow Link */}
                    <div className="mt-5 xs:mt-6 pt-2">
                      <span className="inline-flex items-center text-[13px] xs:text-[13.5px] sm:text-[14px] font-bold text-[#E9500E] group-hover:text-[#D9470A]">
                        Explore workflow
                        <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>

        {/* Show More / Show Less Controls with Framer Motion Micro-interactions */}
        {(canShowMore || canShowLess) && (
          <div className="mt-8 sm:mt-10 flex flex-col xs:flex-row items-center justify-center gap-3 sm:gap-4">
            {canShowMore && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleShowMore}
                aria-expanded={visibleCount > INITIAL_VISIBLE_COUNT}
                aria-label="Show more features"
                className="inline-flex h-11 sm:h-12 w-full xs:w-auto min-w-[190px] sm:min-w-[200px] items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-6 text-sm font-semibold text-[#0F1B33] shadow-2xs transition duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 cursor-pointer"
              >
                <span>Show More</span>
                <ChevronDown className="h-4 w-4 text-[#0F1B33] stroke-[2.2]" />
              </motion.button>
            )}
            {canShowLess && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={handleShowLess}
                aria-expanded={visibleCount > INITIAL_VISIBLE_COUNT}
                aria-label="Show less features"
                className="inline-flex h-11 sm:h-12 w-full xs:w-auto min-w-[190px] sm:min-w-[200px] items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-6 text-sm font-semibold text-[#0F1B33] shadow-2xs transition duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 cursor-pointer"
              >
                <span>Show Less</span>
                <ChevronUp className="h-4 w-4 text-[#0F1B33] stroke-[2.2]" />
              </motion.button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
