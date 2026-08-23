"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Calendar, Factory, History, Layers, ShieldCheck, User } from "lucide-react";

const CAPABILITY_ITEMS = [
  {
    title: "Factory-specific",
    subtitle: "Designed for real brick plants",
    icon: Factory,
    iconBg: "bg-[#FFF3EA]",
    iconColor: "text-[#E9500E]"
  },
  {
    title: "Plant-level",
    subtitle: "Every workflow, every role",
    icon: Layers,
    iconBg: "bg-[#EDFAF3]",
    iconColor: "text-[#059669]"
  },
  {
    title: "Role-aware",
    subtitle: "Right access for every user",
    icon: User,
    iconBg: "bg-[#EDF5FF]",
    iconColor: "text-[#2563EB]"
  },
  {
    title: "Connected history",
    subtitle: "Complete trace, always available",
    icon: History,
    iconBg: "bg-[#F5EEFD]",
    iconColor: "text-[#9333EA]"
  }
] as const;

export function FeaturesHero() {
  const handleExploreClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById("features-grid");
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="relative isolate overflow-hidden border-b border-slate-200/80 bg-[#FAFAF8] pt-8 pb-10 sm:pt-12 sm:pb-14 lg:pt-16 lg:pb-20">
      {/* Subtle Warm Bottom-Center Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_92%,rgba(233,80,14,0.055),transparent_70%)]"
      />

      {/* Decorative Dot Grid - Mid Left */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-[42%] -translate-y-1/2 hidden xl:block opacity-30"
      >
        <svg width="64" height="144" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-[#E9500E]">
          <pattern id="feat-dots-left" x="0" y="0" width="16" height="18" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.5" fill="currentColor" />
          </pattern>
          <rect width="64" height="144" fill="url(#feat-dots-left)" />
        </svg>
      </div>

      {/* Decorative Dot Grid - Lower Right */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-10 hidden xl:block opacity-30"
      >
        <svg width="64" height="144" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-[#E9500E]">
          <pattern id="feat-dots-right" x="0" y="0" width="16" height="18" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.5" fill="currentColor" />
          </pattern>
          <rect width="64" height="144" fill="url(#feat-dots-right)" />
        </svg>
      </div>

      <div className="relative mx-auto w-full max-w-[1280px] px-3.5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1140px] flex-col items-center text-center">
          
          {/* Eyebrow Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="inline-flex items-center gap-1.5 xs:gap-2 rounded-full border border-orange-200/90 bg-white px-3.5 py-1 sm:px-4 sm:py-1.5 shadow-[0_2px_8px_rgba(233,80,14,0.06)]"
          >
            <span className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-[#E9500E] flex-none" />
            <span className="text-[10.5px] xs:text-[11.5px] sm:text-[12.5px] font-extrabold uppercase tracking-[0.14em] text-[#D9470A]">
              BRICKOPS FEATURES
            </span>
          </motion.div>

          {/* Main Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
            className="mt-4 sm:mt-7 max-w-[1100px] text-[28px] xs:text-[34px] sm:text-[46px] md:text-[54px] lg:text-[64px] xl:text-[66px] font-extrabold tracking-[-0.035em] text-[#0F1B33] leading-[1.12] sm:leading-[1.08]"
          >
            Everything your brick plant needs,<br className="hidden md:inline" />{" "}
            <span className="text-[#E9500E]">connected</span> in one place.
          </motion.h1>

          {/* Supporting Copy */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16, ease: "easeOut" }}
            className="mt-3 sm:mt-5 max-w-[760px] text-[14px] xs:text-[15px] sm:text-[17px] lg:text-[19px] leading-[1.52] sm:leading-[1.58] text-slate-600 font-normal px-1 sm:px-0"
          >
            Power your entire brick manufacturing operations with integrated workflows built specifically for real-world plant challenges.
          </motion.p>

          {/* 4 Capability Items Strip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.24, ease: "easeOut" }}
            className="mt-6 sm:mt-8 lg:mt-10 w-full max-w-[1140px] rounded-2xl border border-slate-200/90 bg-white p-0 shadow-[0_4px_24px_rgba(15,27,51,0.04)] overflow-hidden"
          >
            <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 sm:divide-x-0 lg:grid-cols-4 lg:divide-x lg:divide-slate-100">
              {CAPABILITY_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-center gap-3 xs:gap-3.5 px-3.5 py-3 xs:px-4 xs:py-3.5 sm:px-5 sm:py-4 lg:px-6 lg:py-5 text-left transition-colors duration-150 hover:bg-slate-50/70"
                  >
                    <div
                      className={`flex h-10 w-10 xs:h-11 xs:w-11 lg:h-12 lg:w-12 flex-none items-center justify-center rounded-full ${item.iconBg} ${item.iconColor}`}
                    >
                      <Icon className="h-4.5 w-4.5 xs:h-5 xs:w-5 stroke-[2.2]" />
                    </div>
                    <div>
                      <h3 className="text-[13.5px] xs:text-[14px] sm:text-[14.5px] lg:text-[15px] font-bold text-[#0F1B33] leading-snug">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-[11.5px] xs:text-[12px] sm:text-[12.5px] font-medium text-slate-500 leading-snug">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* CTA Buttons Pair */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.32, ease: "easeOut" }}
            className="mt-6 sm:mt-8 lg:mt-9 flex w-full flex-col items-center justify-center gap-3 sm:flex-row sm:gap-5 lg:gap-6"
          >
            {/* Primary CTA */}
            <Link
              href="#features-grid"
              onClick={handleExploreClick}
              className="group inline-flex h-[48px] xs:h-[52px] sm:h-[56px] lg:h-[62px] w-full sm:w-[290px] lg:w-[310px] items-center justify-center gap-2.5 rounded-xl bg-[#E9500E] px-6 sm:px-8 text-[14.5px] xs:text-[15.5px] sm:text-[16px] lg:text-[17px] font-bold text-white shadow-[0_6px_20px_rgba(233,80,14,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#D9470A] hover:shadow-[0_10px_28px_rgba(233,80,14,0.38)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
            >
              <span>Explore All Features</span>
              <ArrowRight className="h-4.5 w-4.5 sm:h-5 sm:w-5 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>

            {/* Secondary CTA */}
            <Link
              href="/book-demo"
              className="group inline-flex h-[48px] xs:h-[52px] sm:h-[56px] lg:h-[62px] w-full sm:w-[230px] lg:w-[250px] items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-6 sm:px-7 text-[14.5px] xs:text-[15.5px] sm:text-[16px] lg:text-[17px] font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
            >
              <Calendar className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-[#0F1B33] flex-none" />
              <span>Book a Demo</span>
            </Link>
          </motion.div>

          {/* Trust Line */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.4 }}
            className="mt-5 sm:mt-7 lg:mt-8 flex items-center justify-center gap-2 text-[13.5px] sm:text-[14.5px] lg:text-[15.5px] font-medium text-slate-600"
          >
            <ShieldCheck className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-emerald-600 flex-none stroke-[2.2]" />
            <span>Trusted by brick plants across India</span>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
