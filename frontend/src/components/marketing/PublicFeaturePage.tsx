"use client";

import Link from "next/link";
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

        {/* CTA Section */}
        <section className="bg-[#0B1830] py-14 text-white sm:py-16">
          <div className="mx-auto flex w-full max-w-[1000px] flex-col items-center px-4 text-center sm:px-6">
            <p className="text-xs font-bold uppercase tracking-[0.20em] text-orange-300">See it with your plant workflow</p>
            <h2 className="mt-3 text-2xl xs:text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Choose a paid plan trial or walk through this workflow in a focused demo.</h2>
            <p className="mt-4 max-w-2xl text-sm xs:text-base leading-7 text-slate-300">Trial availability and duration come from the current plan configuration. You do not need to share customer lists, financial records or detailed production data to request a walkthrough.</p>
            <div className="mt-7 flex w-full max-w-lg flex-col gap-3 sm:flex-row">
              <Link href="/pricing" className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-bold text-white transition hover:bg-[#d04409] hover:shadow-lg">View Plans &amp; Trials</Link>
              <Link href="/book-demo" className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] px-6 font-bold text-white transition hover:bg-white/10">Book Free Demo</Link>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}

