"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  Factory,
  HandCoins,
  ReceiptIndianRupee,
  Sparkles,
  UsersRound,
  WalletCards,
  type LucideIcon
} from "lucide-react";
import { PublicSiteShell } from "./PublicSiteShell";
import { FeatureDetailHero } from "./FeatureDetailHero";
import { KeyCapabilitiesSection } from "./KeyCapabilitiesSection";
import type { PublicFeature } from "@/modules/marketing/public-content";
import { publicFeatureBySlug } from "@/modules/marketing/public-content";

const icons: Record<string, LucideIcon> = {
  "production-management": Factory,
  "inventory-management": Boxes,
  "sales-and-billing": WalletCards,
  "customer-vendor-ledgers": HandCoins,
  "labour-management": UsersRound,
  "expense-management": ReceiptIndianRupee,
  "reports-dashboard": BarChart3
};

export function PublicFeaturePage({ feature }: { feature: PublicFeature }) {
  const related = feature.related.map((slug) => publicFeatureBySlug[slug]).filter((item): item is PublicFeature => Boolean(item));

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

        {/* Workflow Steps Section */}
        <section className="relative overflow-hidden bg-[#0D1930] py-14 text-white sm:py-16 lg:py-20">
          <div aria-hidden className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:42px_42px]" />
          <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-orange-300 sm:text-sm">Simple workflow</p>
              <h2 className="mt-3 max-w-3xl text-2xl xs:text-3xl font-bold tracking-[-0.035em] sm:text-4xl">How the workflow fits together.</h2>
            </motion.div>
            <ol className="mt-8 grid gap-3.5 sm:gap-4 md:grid-cols-5">
              {feature.workflow.map((item, index) => (
                <motion.li
                  key={item}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.08 + index * 0.05 }}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  className="relative rounded-[22px] border border-white/10 bg-white/[0.05] p-5 backdrop-blur-sm transition-colors hover:border-white/20 hover:bg-white/[0.08]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E9500E] text-xs font-bold text-white shadow-sm">
                    {index + 1}
                  </span>
                  <p className="mt-4 text-sm font-semibold leading-6 text-slate-200">{item}</p>
                  {index < feature.workflow.length - 1 ? (
                    <ArrowRight aria-hidden className="absolute -right-2 top-8 z-10 hidden h-4 w-4 text-slate-500 md:block" />
                  ) : null}
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* Benefits Section */}
        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-start">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Practical outcome</p>
                <h2 className="mt-3 text-2xl xs:text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">What this helps the factory team understand more clearly.</h2>
              </motion.div>
              <div className="grid gap-3 sm:grid-cols-2">
                {feature.benefits.map((item, index) => (
                  <motion.div
                    key={item}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.06 + index * 0.04 }}
                    whileHover={{ y: -2, transition: { duration: 0.15 } }}
                    className="flex items-center rounded-[22px] border border-slate-200/90 bg-white p-5 text-sm font-semibold leading-6 text-slate-700 shadow-[0_4px_16px_rgba(15,27,51,0.03)] transition-all hover:border-slate-300 hover:shadow-md"
                  >
                    <Sparkles className="mr-3 h-4 w-4 flex-none text-emerald-600" />
                    <span>{item}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Related Workflows */}
        {related.length ? (
          <section className="border-t border-slate-200/80 bg-[#F6F7F4] py-14 sm:py-16">
            <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Related workflows</p>
              <h2 className="mt-3 text-2xl xs:text-3xl font-bold tracking-[-0.035em] text-[#0F1B33]">Continue exploring BrickOps.</h2>
              <div className="mt-7 grid gap-4 md:grid-cols-3">
                {related.map((item, index) => {
                  const RelatedIcon = icons[item.slug] ?? Boxes;
                  return (
                    <motion.div
                      key={item.slug}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.05 * index }}
                      whileHover={{ y: -4, transition: { duration: 0.18 } }}
                    >
                      <Link
                        href={`/features/${item.slug}`}
                        className="group flex h-full flex-col justify-between rounded-[24px] border border-slate-200/90 bg-white p-5 shadow-[0_4px_16px_rgba(15,27,51,0.03)] transition-all hover:border-orange-300 hover:shadow-md"
                      >
                        <div>
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#E9500E] border border-orange-100 transition-transform group-hover:scale-105">
                            <RelatedIcon className="h-5 w-5" />
                          </div>
                          <h3 className="mt-4 font-bold text-[#0F1B33]">{item.eyebrow}</h3>
                          <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                        </div>
                        <span className="mt-4 inline-flex items-center text-sm font-bold text-[#D9470A]">
                          Explore <ArrowRight className="ml-1 h-4 w-4 transition group-hover:translate-x-1" />
                        </span>
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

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

