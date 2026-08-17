import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicSiteShell } from "./PublicSiteShell";
import type { PublicFeature } from "@/modules/marketing/public-content";
import { publicFeatureBySlug } from "@/modules/marketing/public-content";

const secondaryScreenshotFeatures = new Set(["sales-and-billing", "customer-vendor-ledgers", "labour-management", "expense-management"]);

export function PublicFeaturePage({ feature }: { feature: PublicFeature }) {
  const related = feature.related
    .map((slug) => publicFeatureBySlug[slug])
    .filter((item): item is PublicFeature => Boolean(item));
  const productImage = secondaryScreenshotFeatures.has(feature.slug) ? "/marketing/dashboard_img1.png" : "/marketing/dashboard_img.png";
  return (
    <PublicSiteShell>
      <main>
        <section className="border-b border-slate-200 bg-[linear-gradient(180deg,#fff_0%,#f7f9fc_100%)]">
          <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:items-center lg:px-8">
            <div>
              <Link href="/features" className="text-sm font-semibold text-orange-700">← All features</Link>
              <p className="mt-6 text-sm font-bold uppercase tracking-[0.16em] text-orange-700">{feature.eyebrow}</p>
              <h1 className="mt-3 text-4xl font-bold leading-tight tracking-[-0.035em] text-[#0F1B33] sm:text-5xl">{feature.title}</h1>
              <p className="mt-5 text-lg leading-8 text-slate-600">{feature.description}</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row"><Link href="/book-demo" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white">Book a Free Demo <ArrowRight className="ml-2 h-5 w-5" /></Link><Link href="/pricing" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 font-semibold text-slate-800">View Pricing</Link></div>
            </div>
            <div>
              <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white p-3 shadow-[0_30px_80px_rgba(15,27,51,0.12)]"><Image src={productImage} alt={`Sanitized BrickOps product interface preview for ${feature.eyebrow}`} width={1600} height={1000} sizes="(max-width: 1024px) 100vw, 50vw" className="h-auto w-full rounded-[22px] object-cover" /></div>
              <p className="mt-3 text-xs leading-5 text-slate-500">Sanitized BrickOps product view. The live demo shows the exact workflow screens relevant to this module.</p>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-20"><div className="mx-auto grid w-full max-w-[1240px] gap-5 px-4 sm:px-6 md:grid-cols-2 lg:px-8"><article className="rounded-3xl border border-rose-100 bg-rose-50/50 p-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-700">The problem</p><h2 className="mt-3 text-2xl font-bold text-slate-950">Why this becomes difficult in daily factory work</h2><p className="mt-4 text-base leading-7 text-slate-600">{feature.problem}</p></article><article className="rounded-3xl border border-emerald-100 bg-emerald-50/50 p-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">What BrickOps provides</p><h2 className="mt-3 text-2xl font-bold text-slate-950">One connected workflow instead of separate notes</h2><p className="mt-4 text-base leading-7 text-slate-600">{feature.solution}</p></article></div></section>

        <section className="border-y border-slate-200 bg-[#F7F9FC] py-16 sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Key capabilities</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33] sm:text-4xl">What you can manage in BrickOps</h2><div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{feature.capabilities.map((item) => <div key={item} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm font-medium text-slate-700"><CheckCircle2 className="mt-0.5 h-5 w-5 flex-none text-emerald-600" /><span>{item}</span></div>)}</div></div></section>

        <section className="py-16 sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Simple workflow</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33] sm:text-4xl">How the workflow fits together</h2></div><ol className="mt-9 grid gap-4 md:grid-cols-5">{feature.workflow.map((item, index) => <li key={item} className="rounded-3xl border border-slate-200 p-5"><span className="text-xs font-bold text-orange-700">STEP {index + 1}</span><p className="mt-3 text-sm font-semibold leading-6 text-slate-800">{item}</p></li>)}</ol></div></section>

        <section className="border-y border-slate-200 bg-[#0F1B33] py-16 text-white sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-300">Practical outcome</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">What this helps the factory team understand more clearly</h2></div><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{feature.benefits.map((item) => <div key={item} className="rounded-3xl border border-white/15 bg-white/5 p-5 text-sm leading-6 text-slate-200">{item}</div>)}</div></div></section>

        {related.length ? <section className="py-16 sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Related workflows</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33]">Continue exploring BrickOps</h2><div className="mt-7 grid gap-4 md:grid-cols-3">{related.map((item) => <Link href={`/features/${item.slug}`} key={item.slug} className="group rounded-3xl border border-slate-200 p-5 transition hover:border-orange-200 hover:shadow-lg"><h3 className="font-bold text-slate-950">{item.eyebrow}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p><span className="mt-4 inline-flex items-center text-sm font-semibold text-orange-700">Explore <ArrowRight className="ml-1 h-4 w-4 transition group-hover:translate-x-1" /></span></Link>)}</div></div></section> : null}

        <section className="bg-orange-50 py-14"><div className="mx-auto flex w-full max-w-[1000px] flex-col items-center px-4 text-center sm:px-6"><h2 className="text-3xl font-bold text-[#0F1B33]">See this workflow using a real BrickOps demo</h2><p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Tell us what you currently track at your plant and we can focus the demo on the workflows that matter to your team.</p><Link href="/book-demo" className="mt-6 inline-flex min-h-[52px] items-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white">Book a Free Demo</Link></div></section>
      </main>
    </PublicSiteShell>
  );
}
