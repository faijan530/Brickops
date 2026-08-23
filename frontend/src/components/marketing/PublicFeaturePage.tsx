"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  Factory,
  HandCoins,
  ReceiptIndianRupee,
  UsersRound,
  WalletCards,
  type LucideIcon
} from "lucide-react";
import { PublicSiteShell } from "./PublicSiteShell";
import { FeatureDetailHero } from "./FeatureDetailHero";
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
      <main className="bg-[#FBFAF7]">
        <FeatureDetailHero feature={feature} />


        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto grid w-full max-w-[1240px] gap-5 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <article className="rounded-[30px] border border-orange-200 bg-[linear-gradient(145deg,#fff8f2_0%,#ffffff_82%)] p-6 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D9470A]">The daily problem</p>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#0F1B33]">Why this becomes difficult when records are separate.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">{feature.problem}</p>
            </article>
            <article className="rounded-[30px] border border-emerald-200 bg-[linear-gradient(145deg,#f2fff8_0%,#ffffff_82%)] p-6 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">With BrickOps</p>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#0F1B33]">Keep the workflow connected to the records it changes.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">{feature.solution}</p>
            </article>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white py-14 sm:py-16 lg:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Key capabilities</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">What you can manage in this BrickOps workflow.</h2>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {feature.capabilities.map((item, index) => (
                <div key={item} className="flex gap-3 rounded-2xl border border-slate-200 bg-[#FBFCFD] p-4 text-sm font-semibold text-slate-700">
                  <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-4 w-4" /></span>
                  <span className="pt-1">{item}</span>
                  <span className="ml-auto text-[10px] font-bold text-slate-300">{String(index + 1).padStart(2, "0")}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[#0D1930] py-14 text-white sm:py-16 lg:py-20">
          <div aria-hidden className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:42px_42px]" />
          <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <p className="text-xs font-bold uppercase tracking-[0.20em] text-orange-300 sm:text-sm">Simple workflow</p>
            <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-[-0.035em] sm:text-4xl">How the workflow fits together.</h2>
            <ol className="mt-8 grid gap-3 md:grid-cols-5">
              {feature.workflow.map((item, index) => (
                <li key={item} className="relative rounded-[22px] border border-white/10 bg-white/[0.05] p-5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E9500E] text-xs font-bold text-white">{index + 1}</span>
                  <p className="mt-4 text-sm font-semibold leading-6 text-slate-200">{item}</p>
                  {index < feature.workflow.length - 1 ? <ArrowRight aria-hidden className="absolute -right-2 top-8 z-10 hidden h-4 w-4 text-slate-500 md:block" /> : null}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="py-14 sm:py-16 lg:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-start">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Practical outcome</p>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-4xl">What this helps the factory team understand more clearly.</h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {feature.benefits.map((item) => <div key={item} className="rounded-[22px] border border-slate-200 bg-white p-5 text-sm font-semibold leading-6 text-slate-700 shadow-[0_14px_38px_rgba(15,27,51,0.04)]">{item}</div>)}
              </div>
            </div>
          </div>
        </section>

        {related.length ? (
          <section className="border-t border-slate-200 bg-[#F6F7F4] py-14 sm:py-16">
            <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Related workflows</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] text-[#0F1B33]">Continue exploring BrickOps.</h2>
              <div className="mt-7 grid gap-4 md:grid-cols-3">
                {related.map((item) => {
                  const RelatedIcon = icons[item.slug] ?? Boxes;
                  return <Link href={`/features/${item.slug}`} key={item.slug} className="group rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_14px_38px_rgba(15,27,51,0.04)] transition hover:-translate-y-1 hover:border-orange-200"><RelatedIcon className="h-5 w-5 text-[#E9500E]" /><h3 className="mt-4 font-bold text-[#0F1B33]">{item.eyebrow}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p><span className="mt-4 inline-flex items-center text-sm font-bold text-[#D9470A]">Explore <ArrowRight className="ml-1 h-4 w-4 transition group-hover:translate-x-1" /></span></Link>;
                })}
              </div>
            </div>
          </section>
        ) : null}

        <section className="bg-[#0B1830] py-14 text-white sm:py-16">
          <div className="mx-auto flex w-full max-w-[1000px] flex-col items-center px-4 text-center sm:px-6">
            <p className="text-xs font-bold uppercase tracking-[0.20em] text-orange-300">See it with your plant workflow</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Choose a paid plan trial or walk through this workflow in a focused demo.</h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">Trial availability and duration come from the current plan configuration. You do not need to share customer lists, financial records or detailed production data to request a walkthrough.</p>
            <div className="mt-7 flex w-full max-w-lg flex-col gap-3 sm:flex-row">
              <Link href="/pricing" className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-bold text-white">View Plans &amp; Trials</Link>
              <Link href="/book-demo" className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] px-6 font-bold text-white">Book Free Demo</Link>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
