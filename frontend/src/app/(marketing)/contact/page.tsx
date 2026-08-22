import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Clock,
  Headphones,
  Mail,
  MessageCircle,
  Phone,
  Presentation,
  Shield,
  UserCheck
} from "lucide-react";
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
        <section className="relative overflow-hidden py-5 sm:py-12 lg:py-14">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgba(233,80,14,0.06),transparent_30%),radial-gradient(circle_at_10%_90%,rgba(37,99,235,0.04),transparent_30%)]" />
          
          <div className="relative mx-auto max-w-[1280px] px-3.5 sm:px-6 lg:px-8 xl:px-12">
            <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[38%_62%] lg:items-start lg:gap-8 xl:gap-10">
              {/* LEFT COLUMN */}
              <div className="flex flex-col">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.18em] text-[#E9500E]">CONTACT BRICKOPS</p>
                <h1 className="mt-1.5 text-2xl font-extrabold tracking-[-0.035em] text-[#0F1B33] sm:text-3xl lg:text-[34px] lg:leading-[1.15]">
                  Talk to us about<br className="hidden sm:inline" />{" "}
                  your factory<br className="hidden sm:inline" />{" "}
                  <span className="text-[#E9500E]">workflow,</span> not a checklist.
                </h1>

                <div className="mt-2.5 h-[3px] w-10 rounded-full bg-[#E9500E]" />

                <p className="mt-2 text-xs leading-5 text-slate-600 sm:text-sm">
                  Ask about product fit, a live demo, plans, billing, onboarding or support for your brick factory.
                </p>

                {/* COMPANY CARD */}
                <article className="mt-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_4px_16px_rgba(15,27,51,0.03)]">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-[#FFF4EE] text-[#E9500E]">
                      <Building2 className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-xs sm:text-sm font-bold text-[#0F1B33]">BrickOps by JASIQ Labs</h2>
                      <p className="text-[11px] text-slate-500 truncate">SaaS product operated by {siteConfig.companyName}</p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    <div>
                      <span className="block font-bold text-[#0F1B33]">Email</span>
                      <a href={siteConfig.supportEmailHref} className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-[#E9500E] hover:underline">
                        <Mail className="h-3.5 w-3.5 flex-none" />
                        <span className="break-all sm:break-normal">{siteConfig.supportEmail}</span>
                      </a>
                    </div>
                    <div>
                      <span className="block font-bold text-[#0F1B33]">Phone</span>
                      <a href={siteConfig.supportPhoneHref} className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-[#E9500E] hover:underline">
                        <Phone className="h-3.5 w-3.5 flex-none" />
                        <span>{siteConfig.supportPhone}</span>
                      </a>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs border-t border-slate-100/70 pt-2">
                    <div>
                      <span className="block font-bold text-[#0F1B33]">Registered office</span>
                      <address className="mt-0.5 not-italic leading-4 text-slate-600 text-[11px]">
                        {siteConfig.registeredAddress}
                      </address>
                    </div>
                    <div>
                      <span className="block font-bold text-[#0F1B33]">CIN</span>
                      <span className="mt-0.5 block font-mono text-[11px] text-slate-600">{siteConfig.companyCin}</span>
                    </div>
                  </div>
                </article>

                {/* DEMO & WHATSAPP CARDS */}
                <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <article className="rounded-xl border border-[#DBE7FF] bg-[#F0F5FF] p-3 flex flex-col justify-between">
                    <div>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-xs">
                        <Presentation className="h-3.5 w-3.5" />
                      </span>
                      <h3 className="mt-2 text-xs font-bold text-[#0F1B33]">Focused Walkthrough</h3>
                      <p className="mt-0.5 text-[11px] leading-4 text-slate-600">Review workflows on our demo page.</p>
                    </div>
                    <Link href="/book-demo" className="mt-2 inline-flex items-center text-xs font-bold text-[#2563EB] hover:underline">
                      Open demo page <ArrowRight className="ml-1 h-3.5 w-3.5" />
                    </Link>
                  </article>

                  {siteConfig.isWhatsappConfigured ? (
                    <article className="rounded-xl border border-[#D1FAE5] bg-[#ECFDF5] p-3 flex flex-col justify-between">
                      <div>
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#059669] shadow-xs">
                          <MessageCircle className="h-3.5 w-3.5" />
                        </span>
                        <h3 className="mt-2 text-xs font-bold text-[#0F1B33]">WhatsApp Chat</h3>
                        <p className="mt-0.5 text-[11px] leading-4 text-slate-600">Chat directly with support team.</p>
                      </div>
                      <a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center text-xs font-bold text-[#059669] hover:underline">
                        Open WhatsApp →
                      </a>
                    </article>
                  ) : null}
                </div>
              </div>

              {/* RIGHT COLUMN — FORM */}
              <div className="w-full">
                <DeferredDemoLeadForm compact />
              </div>
            </div>

            {/* BOTTOM TRUST STRIP */}
            <div className="mt-10 sm:mt-12 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-slate-100">
                <div className="flex items-start gap-3.5 lg:px-4 first:lg:pl-0 last:lg:pr-0">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-[#FFF4EE] text-[#E9500E]">
                    <Shield className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-[#0F1B33]">Your information is secure</h4>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">We value your privacy and never share your data.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 lg:px-4 first:lg:pl-0 last:lg:pr-0">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-[#FFF4EE] text-[#E9500E]">
                    <Clock className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-[#0F1B33]">Quick response</h4>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">Our team typically responds within one business day.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 lg:px-4 first:lg:pl-0 last:lg:pr-0">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-[#FFF4EE] text-[#E9500E]">
                    <UserCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-[#0F1B33]">Built for brick factories</h4>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">Solutions designed around real plant operations.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 lg:px-4 first:lg:pl-0 last:lg:pr-0">
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-[#FFF4EE] text-[#E9500E]">
                    <Headphones className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-[#0F1B33]">Here to support</h4>
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">From demo to onboarding and beyond.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}

