import Link from "next/link";
import { ArrowRight, Building2, MessageCircle, Presentation, ShieldCheck } from "lucide-react";
import { DeferredDemoLeadForm } from "@/components/marketing/DeferredMarketingWidgets";
import { PublicSiteShell } from "@/components/marketing/PublicSiteShell";
import { buildMarketingMetadata, siteConfig } from "@/lib/seo/site";

export const metadata = buildMarketingMetadata({
  title: "Contact BrickOps by JASIQ Labs",
  description: "Contact BrickOps by JASIQ Labs about demos, pricing, onboarding, billing support or brick factory operations software requirements.",
  path: "/contact"
});

export default function ContactPage() {
  return (
    <PublicSiteShell>
      <main className="bg-[#FBFAF7]">
        <section className="relative overflow-hidden border-b border-slate-200 py-12 sm:py-14 lg:py-16">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_88%_8%,rgba(233,80,14,0.10),transparent_26%),radial-gradient(circle_at_8%_82%,rgba(5,150,105,0.07),transparent_26%)]" />
          <div className="relative mx-auto grid w-full max-w-[1240px] gap-8 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:px-8">
            <div className="lg:pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Contact BrickOps</p>
              <h1 className="mt-3 text-4xl font-bold tracking-[-0.045em] text-[#0F1B33] sm:text-5xl lg:text-[56px] lg:leading-[1.05]">Talk to us about your factory workflow, not a generic software checklist.</h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">Ask about product fit, a live demo, plans, billing, onboarding or support for your brick factory. The enquiry form intentionally asks for only basic context.</p>

              <div className="mt-7 grid gap-3">
                <article className="flex gap-4 rounded-[22px] border border-slate-200 bg-white p-4 shadow-[0_12px_32px_rgba(15,27,51,0.04)]">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-orange-50 text-[#E9500E]"><Building2 className="h-5 w-5" /></span>
                  <div className="min-w-0">
                    <h2 className="font-bold text-[#0F1B33]">BrickOps by JASIQ Labs</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-600">BrickOps is a SaaS product developed and operated by {siteConfig.companyName} for brick manufacturing businesses.</p>
                    <dl className="mt-4 space-y-2 text-sm text-slate-600">
                      <div><dt className="inline font-semibold text-slate-800">Email: </dt><dd className="inline"><a className="font-semibold text-[#D9470A] hover:underline" href={siteConfig.supportEmailHref}>{siteConfig.supportEmail}</a></dd></div>
                      <div><dt className="inline font-semibold text-slate-800">Phone: </dt><dd className="inline"><a className="font-semibold text-[#D9470A] hover:underline" href={siteConfig.supportPhoneHref}>{siteConfig.supportPhone}</a></dd></div>
                      <div><dt className="font-semibold text-slate-800">Registered office</dt><dd className="mt-1"><address className="not-italic leading-6">{siteConfig.registeredAddress}</address></dd></div>
                      <div><dt className="inline font-semibold text-slate-800">CIN: </dt><dd className="inline">{siteConfig.companyCin}</dd></div>
                    </dl>
                  </div>
                </article>
                <article className="flex gap-4 rounded-[22px] border border-slate-200 bg-white p-4 shadow-[0_12px_32px_rgba(15,27,51,0.04)]">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-blue-50 text-[#3157A3]"><Presentation className="h-5 w-5" /></span>
                  <div><h2 className="font-bold text-[#0F1B33]">Want a focused walkthrough?</h2><p className="mt-1 text-sm leading-6 text-slate-600">Tell us which workflow you want to review, or use the dedicated demo page.</p><Link href="/book-demo" className="mt-2 inline-flex items-center text-sm font-bold text-[#D9470A]">Open demo page <ArrowRight className="ml-1 h-4 w-4" /></Link></div>
                </article>
                {siteConfig.isWhatsappConfigured ? <article className="flex gap-4 rounded-[22px] border border-emerald-200 bg-emerald-50/70 p-4"><span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white text-emerald-700"><MessageCircle className="h-5 w-5" /></span><div><h2 className="font-bold text-[#0F1B33]">WhatsApp</h2><p className="mt-1 text-sm leading-6 text-slate-600">Use the configured BrickOps WhatsApp channel for a direct conversation.</p><a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-bold text-emerald-700">Open WhatsApp →</a></div></article> : null}
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs font-semibold text-slate-500"><ShieldCheck className="h-4 w-4 text-emerald-600" />No GSTIN, customer list, payment credential or financial record is required to contact us.</div>
            </div>

            <div className="rounded-[34px] border border-slate-200 bg-white/60 p-3 shadow-[0_28px_80px_rgba(15,27,51,0.08)] backdrop-blur sm:p-4">
              <DeferredDemoLeadForm compact />
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
