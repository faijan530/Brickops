"use client";

import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2
} from "lucide-react";
import { PublicSiteShell } from "./PublicSiteShell";
import { FeatureDetailHero } from "./FeatureDetailHero";
import { KeyCapabilitiesSection } from "./KeyCapabilitiesSection";
import { FeatureWorkflowSection } from "./FeatureWorkflowSection";
import { FeaturePracticalOutcomes } from "./FeaturePracticalOutcomes";
import { RelatedWorkflowsSection } from "./RelatedWorkflowsSection";
import { FeatureConversionCTA } from "./FeatureConversionCTA";
import type { PublicFeature } from "@/modules/marketing/public-content";

export function PublicFeaturePage({ feature }: { feature: PublicFeature }) {
  return (
    <PublicSiteShell>
      <main className="bg-[#FBFAF7] overflow-hidden">
        <FeatureDetailHero feature={feature} />

        {/* Problem vs Solution Comparison Section */}
        <section className="py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid w-full max-w-[1240px] gap-5 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            {/* The Daily Problem Card */}
            <motion.article
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.08, ease: "easeOut" }}
              whileHover={{ y: -3, transition: { duration: 0.18 } }}
              className="group relative flex flex-col justify-between rounded-[26px] sm:rounded-[30px] border border-orange-200/90 bg-[linear-gradient(145deg,#fff8f2_0%,#ffffff_82%)] p-6 sm:p-8 shadow-[0_4px_20px_rgba(233,80,14,0.03)] transition-all duration-200 hover:border-orange-300 hover:shadow-[0_12px_32px_rgba(233,80,14,0.07)]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-100/80 text-[#D9470A]">
                    <AlertCircle className="h-3.5 w-3.5 stroke-[2.2]" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D9470A]">
                    The daily problem
                  </p>
                </div>
                <h2 className="mt-3.5 text-xl xs:text-2xl font-bold tracking-tight text-[#0F1B33]">
                  Why this becomes difficult when records are separate.
                </h2>
                <p className="mt-3.5 text-sm xs:text-base leading-7 text-slate-600">
                  {feature.problem}
                </p>
              </div>
            </motion.article>

            {/* With BrickOps Solution Card */}
            <motion.article
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.16, ease: "easeOut" }}
              whileHover={{ y: -3, transition: { duration: 0.18 } }}
              className="group relative flex flex-col justify-between rounded-[26px] sm:rounded-[30px] border border-emerald-200/90 bg-[linear-gradient(145deg,#f2fff8_0%,#ffffff_82%)] p-6 sm:p-8 shadow-[0_4px_20px_rgba(5,150,105,0.03)] transition-all duration-200 hover:border-emerald-300 hover:shadow-[0_12px_32px_rgba(5,150,105,0.07)]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 stroke-[2.2]" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                    With BrickOps
                  </p>
                </div>
                <h2 className="mt-3.5 text-xl xs:text-2xl font-bold tracking-tight text-[#0F1B33]">
                  Keep the workflow connected to the records it changes.
                </h2>
                <p className="mt-3.5 text-sm xs:text-base leading-7 text-slate-600">
                  {feature.solution}
                </p>
              </div>
            </motion.article>
          </div>
        </section>

        <KeyCapabilitiesSection feature={feature} />

        <FeatureWorkflowSection feature={feature} />

        <FeaturePracticalOutcomes feature={feature} />

        <RelatedWorkflowsSection feature={feature} />

        {/* Reusable Final Conversion CTA Section */}
        <FeatureConversionCTA feature={feature} />
      </main>
    </PublicSiteShell>
  );
}

