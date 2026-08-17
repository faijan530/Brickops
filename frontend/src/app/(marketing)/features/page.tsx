import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { publicFeatures } from "@/modules/marketing/public-content";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Features - Production, Inventory, Sales, Labour & Reports",
  description: "Explore BrickOps features for brick production, raw material inventory, sales and billing, customer and vendor accounts, labour, expenses and management reporting.",
  path: "/features"
});

export default function FeaturesPage() {
  return <PublicSiteShell><main><section className="border-b border-slate-200 bg-[#F7F9FC] py-16 sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">BrickOps product</p><h1 className="mt-3 max-w-4xl text-4xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-5xl">Connected workflows for day-to-day brick factory operations</h1><p className="mt-5 max-w-3xl text-lg leading-8 text-slate-600">Explore the currently supported BrickOps workflows. Future modules are not presented here as live product capabilities.</p></div></section><section className="py-16 sm:py-20"><div className="mx-auto grid w-full max-w-[1240px] gap-5 px-4 sm:px-6 md:grid-cols-2 lg:px-8">{publicFeatures.map((feature) => <Link key={feature.slug} href={`/features/${feature.slug}`} className="group rounded-3xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-xl"><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">{feature.eyebrow}</p><h2 className="mt-3 text-2xl font-bold text-slate-950">{feature.title}</h2><p className="mt-3 text-sm leading-6 text-slate-600">{feature.description}</p><div className="mt-5 flex flex-wrap gap-2">{feature.capabilities.slice(0, 4).map((item) => <span key={item} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">{item}</span>)}</div><span className="mt-6 inline-flex items-center text-sm font-semibold text-orange-700">Explore this workflow <ArrowRight className="ml-1 h-4 w-4 transition group-hover:translate-x-1" /></span></Link>)}</div></section><section className="border-t border-slate-200 bg-orange-50 py-14"><div className="mx-auto flex w-full max-w-[900px] flex-col items-center px-4 text-center sm:px-6"><h2 className="text-3xl font-bold text-[#0F1B33]">Want to see these workflows with your factory use case?</h2><Link href="/book-demo" className="mt-6 inline-flex min-h-[52px] items-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white">Book a Free Demo</Link></div></section></main></PublicSiteShell>;
}
