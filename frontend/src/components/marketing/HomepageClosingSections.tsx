import Link from "next/link";
import { ArrowRight, CheckCircle2, MessageCircleQuestion, ShieldCheck } from "lucide-react";
import { DeferredPublicPricing } from "./DeferredMarketingWidgets";
import { marketingFaqs } from "@/modules/marketing/public-content";
import { siteConfig } from "@/lib/seo/site";

export function HomepageClosingSections() {
  return (
    <>
      <section id="pricing-preview" className="relative overflow-hidden border-y border-slate-200 bg-[#F6F7F4] py-11 sm:py-12 lg:py-14">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_84%_12%,rgba(5,150,105,0.08),transparent_28%),radial-gradient(circle_at_12%_80%,rgba(233,80,14,0.08),transparent_26%)]" />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Simple, transparent plans</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[48px] lg:leading-[1.08]">
                Choose your paid plan. <span className="text-[#E9500E]">Start its configured trial when available.</span>
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">Trial duration and pricing are shown from BrickOps&apos; current billing configuration. If a plan has no trial, payment is required before operational access.</p>
            </div>
            <Link href="/pricing" className="group inline-flex min-h-11 items-center self-start rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0F1B33] shadow-xs transition-all hover:border-orange-200 hover:text-[#D9470A] hover:shadow-sm lg:self-auto">
              Compare all plans <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
          <DeferredPublicPricing preview />
          <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 text-xs sm:text-sm font-medium text-slate-600 shadow-xs backdrop-blur sm:grid-cols-3 sm:p-5">
            {["Trial duration is configured per paid plan", "Published pricing is server-confirmed", "No permanent FREE fallback after trial or cancellation"].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 flex-none text-emerald-600" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-white py-11 sm:py-12 lg:py-14">
        <div aria-hidden className="absolute inset-0 opacity-40 [background-image:radial-gradient(circle,rgba(15,27,51,0.045)_1px,transparent_1.2px)] [background-size:28px_28px]" />
        <div className="relative mx-auto grid w-full max-w-[1120px] gap-7 px-4 sm:px-6 lg:grid-cols-[0.68fr_1.32fr] lg:gap-10 lg:px-8">
          <div className="lg:pt-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-[#E9500E] ring-1 ring-orange-100"><MessageCircleQuestion className="h-5 w-5" /></span>
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.20em] text-[#D9470A] sm:text-sm">Questions before you start</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[44px] lg:leading-[1.08]">The practical things factory teams usually want to confirm.</h2>
            <p className="mt-4 max-w-md text-base leading-7 text-slate-600">Clear answers about mobile use, staff accounts, plants, dues and setup before you create a workspace.</p>
            <Link href="/contact" className="mt-5 inline-flex min-h-11 items-center text-sm font-bold text-[#D9470A]">Still have a question? Contact us <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_24px_70px_rgba(15,27,51,0.08)]">
            {marketingFaqs.map((item) => (
              <details key={item.question} className="group px-5 sm:px-6">
                <summary className="flex min-h-[66px] cursor-pointer list-none items-center justify-between gap-5 py-3.5 font-bold text-[#0F1B33] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-orange-100">
                  <span>{item.question}</span>
                  <span aria-hidden className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#F5F7FA] text-lg font-medium text-slate-500 transition group-open:rotate-45 group-open:bg-orange-50 group-open:text-[#E9500E]">+</span>
                </summary>
                <p className="max-w-2xl pb-4 pr-8 text-sm leading-6 text-slate-600">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#0B1830] py-11 text-white sm:py-12 lg:py-14">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-20%,rgba(233,80,14,0.34),transparent_42%),linear-gradient(90deg,rgba(255,255,255,0.018)_1px,transparent_1px),linear-gradient(rgba(255,255,255,0.018)_1px,transparent_1px)] [background-size:auto,42px_42px,42px_42px]" />
        <div className="relative mx-auto w-full max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-7 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[0.08] px-3 py-2 text-xs font-bold text-emerald-300"><ShieldCheck className="h-4 w-4" /> Paid plans · configurable trials</div>
              <p className="mt-5 text-xs font-bold uppercase tracking-[0.20em] text-orange-300 sm:text-sm">Start your factory workspace</p>
              <h2 className="mt-3 max-w-4xl text-3xl font-bold tracking-[-0.04em] sm:text-4xl lg:text-[50px] lg:leading-[1.06]">Start with your real factory records. Build the operating picture from there.</h2>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">Choose a paid plan and start its configured trial when available. If you prefer a walkthrough first, book a free demo focused on the workflows your plant actually uses.</p>
            </div>
            <div className="grid min-w-[230px] gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <Link href="/pricing" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-bold text-white shadow-[0_16px_38px_rgba(233,80,14,0.25)] transition hover:bg-orange-700">View Plans &amp; Trials <ArrowRight className="ml-2 h-4 w-4" /></Link>
              <Link href="/book-demo" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] px-6 font-bold text-white transition hover:bg-white/[0.09]">Book Free Demo</Link>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-sm text-slate-400">
            <span>Production &amp; stock</span><span>Sales &amp; dues</span><span>Labour &amp; expenses</span><span>Plant-level reports</span>
          </div>
          {siteConfig.isWhatsappConfigured ? <a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" className="mt-4 inline-flex text-sm font-bold text-emerald-300 hover:text-emerald-200">Prefer WhatsApp? Chat with BrickOps</a> : null}
        </div>
      </section>
    </>
  );
}
