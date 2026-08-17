import Link from "next/link";
import { PublicPricing } from "@/components/marketing/PublicPricing";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "BrickOps Pricing | Plans for Brick Factory Operations",
  description: "See active public BrickOps plans and plant/user limits published from the BrickOps billing system, or request a demo for plan guidance.",
  path: "/pricing"
});

export default function PricingPage() {
  return <PublicSiteShell><main><section className="border-b border-slate-200 bg-[#F7F9FC] py-16 sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Pricing</p><h1 className="mt-3 max-w-4xl text-4xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-5xl">Clear plan information without exposing internal billing configuration</h1><p className="mt-5 max-w-3xl text-lg leading-8 text-slate-600">BrickOps displays only plans explicitly marked active and public by SaaS administration. Internal, legacy and support-only billing details stay private.</p></div></section><section className="py-16 sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><PublicPricing /><div className="mt-10 rounded-3xl border border-slate-200 bg-[#F7F9FC] p-6 sm:p-8"><h2 className="text-2xl font-bold text-slate-950">What a plan controls</h2><p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">BrickOps plan configuration can control plant/user limits and selected feature entitlements. The application enforces those limits server-side; the website is only a public view of approved plan information.</p><div className="mt-5 flex flex-wrap gap-3"><Link href="/book-demo" className="inline-flex min-h-11 items-center rounded-xl bg-[#E9500E] px-5 text-sm font-semibold text-white">Book a Free Demo</Link><Link href="/contact" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800">Ask a Pricing Question</Link></div></div></div></section></main></PublicSiteShell>;
}
