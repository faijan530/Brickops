import Link from "next/link";
import { DemoLeadForm } from "@/components/marketing/DemoLeadForm";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata, siteConfig } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "Contact BrickOps by JASIQ Labs",
  description: "Contact BrickOps by JASIQ Labs about demos, pricing, onboarding or brick factory operations software requirements.",
  path: "/contact"
});

export default function ContactPage() {
  return <PublicSiteShell><main><section className="border-b border-slate-200 bg-[#F7F9FC] py-16 sm:py-20"><div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Contact</p><h1 className="mt-3 text-4xl font-bold tracking-[-0.035em] text-[#0F1B33] sm:text-5xl">Talk to the BrickOps team</h1><p className="mt-5 max-w-3xl text-lg leading-8 text-slate-600">Ask about product fit, a live demo, plan configuration or onboarding for your brick factory.</p></div></section><section className="py-16 sm:py-20"><div className="mx-auto grid w-full max-w-[1240px] gap-8 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8"><div className="space-y-5"><article className="rounded-3xl border border-slate-200 p-6"><h2 className="text-xl font-bold text-slate-950">BrickOps by JASIQ Labs</h2><p className="mt-3 text-sm leading-6 text-slate-600">BrickOps is developed by JASIQ Labs Private Limited for brick manufacturing operations.</p></article><article className="rounded-3xl border border-slate-200 p-6"><h2 className="text-xl font-bold text-slate-950">Need a product walkthrough?</h2><p className="mt-3 text-sm leading-6 text-slate-600">Use the form and tell us the workflow you want to review. We keep the public enquiry form intentionally small.</p><Link href="/book-demo" className="mt-4 inline-flex font-semibold text-orange-700">Open dedicated demo page →</Link></article>{siteConfig.isWhatsappConfigured ? <article className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6"><h2 className="text-xl font-bold text-slate-950">WhatsApp</h2><p className="mt-3 text-sm leading-6 text-slate-600">Use the configured BrickOps WhatsApp link for a direct conversation.</p><a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" className="mt-4 inline-flex font-semibold text-emerald-700">Open WhatsApp →</a></article> : null}</div><DemoLeadForm compact /></div></section></main></PublicSiteShell>;
}
