import Image from "next/image";
import Link from "next/link";
import { ArrowRight, FileText, Smartphone, Users } from "lucide-react";
import { EverydayOperations } from "./EverydayOperations";
import { PlantProblemSolution } from "./PlantProblemSolution";
import { PremiumHero } from "./PremiumHero";
import { PublicSiteShell } from "./PublicSiteShell";
import { PublicPricing } from "./PublicPricing";
import { getHomepageStructuredData, siteConfig } from "@/lib/seo/site";
import { marketingFaqs } from "@/modules/marketing/public-content";

const roles = [
  ["Owner", "One operating picture for production, stock, dues, expenses and reports."],
  ["Plant Manager", "Daily production, materials, stock movement, damage and plant activity."],
  ["Accountant", "Payments, invoices, customer/vendor accounts and expenses."],
  ["Sales Team", "Sales records, collections, customer outstanding and invoices."]
] as const;

const recordPrinciples = [
  ["Role-aware access", "People see the actions and records relevant to their responsibilities."],
  ["Plant-level context", "Operational activity stays connected to the relevant plant and authorized users."],
  ["Transaction history", "Important stock and financial movements keep a traceable history."],
  ["Safer corrections", "Supported flows use controlled reversals instead of silently rewriting posted history."]
] as const;

export function PublicHomepage() {
  const structuredData = getHomepageStructuredData();

  return (
    <PublicSiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <main className="overflow-hidden bg-white">
        <PremiumHero />

        <PlantProblemSolution />

        <EverydayOperations />

        <section className="relative overflow-hidden bg-[#0D1930] py-16 text-white sm:py-20 lg:py-24" id="how-it-works">
          <div aria-hidden className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_15%_20%,rgba(233,80,14,0.22),transparent_24%),linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] [background-size:auto,48px_48px,48px_48px]" />
          <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-end">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-300">How it works</p>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] sm:text-4xl lg:text-[44px]">Start with the factory you already run.</h2>
                <p className="mt-4 max-w-xl text-base leading-7 text-slate-300">Configure the basics once. Record daily operations. Use the connected result to review stock, dues and what needs attention.</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
                <Link href="/register?plan=FREE" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white shadow-[0_18px_38px_rgba(233,80,14,0.22)]">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
                <Link href="/book-demo" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-6 font-semibold text-white hover:bg-white/10">Book Demo</Link>
              </div>
            </div>

            <div className="relative mt-12 grid gap-6 md:grid-cols-3">
              <div aria-hidden className="absolute left-[16.5%] right-[16.5%] top-7 hidden h-px bg-gradient-to-r from-orange-400/30 via-orange-300/80 to-orange-400/30 md:block" />
              {[
                ["01", "Configure your factory", "Add plants, materials, units, brick sizes, categories and authorized users."],
                ["02", "Record daily operations", "Capture purchases, production, sales, payments, stock adjustments, labour and expenses."],
                ["03", "Review and act", "Use stock, dues, operational alerts, dashboards and reports to decide what needs attention."]
              ].map(([number, title, text]) => (
                <article key={number} className="relative pt-1">
                  <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-orange-300/30 bg-[#162540] text-sm font-bold text-orange-300 shadow-[0_10px_30px_rgba(0,0,0,0.18)]">{number}</div>
                  <h3 className="mt-6 text-xl font-bold">{title}</h3>
                  <p className="mt-3 max-w-sm text-sm leading-6 text-slate-300">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#F7F9FC] py-16 sm:py-20 lg:py-24" id="for-roles">
          <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">For the people running the factory</p>
              <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl lg:text-[44px]">The right operating view for every responsibility.</h2>
              <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">BrickOps is responsive across desktop and mobile, with role-aware access so each person can focus on the work they are responsible for.</p>

              <div className="mt-8 divide-y divide-slate-200 rounded-[28px] border border-slate-200 bg-white px-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)] sm:px-6">
                {roles.map(([role, text]) => <div key={role} className="grid gap-2 py-5 sm:grid-cols-[150px_1fr] sm:gap-5"><div className="flex items-center gap-2"><Users className="h-4 w-4 text-orange-700" /><p className="font-bold text-slate-950">{role}</p></div><p className="text-sm leading-6 text-slate-600">{text}</p></div>)}
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[620px]">
              <div aria-hidden className="absolute -inset-8 rounded-full bg-orange-100/50 blur-3xl" />
              <div className="relative overflow-hidden rounded-[34px] border border-slate-200 bg-white p-3 shadow-[0_34px_90px_rgba(15,23,42,0.13)]">
                <div className="mb-3 flex items-center justify-between px-2 py-1 text-xs font-semibold text-slate-500"><span className="flex items-center gap-2"><Smartphone className="h-4 w-4 text-orange-700" />Responsive workspace</span><span>Plant · Office · Phone</span></div>
                <div className="overflow-hidden rounded-[26px] bg-slate-50">
                  <Image src="/marketing/dashboard_img.png" alt="BrickOps responsive dashboard experience" width={1600} height={1000} sizes="(max-width: 1024px) 92vw, 600px" className="h-auto w-full" />
                </div>
              </div>
              <div className="relative mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {["Large touch targets", "Clear validation", "Role-aware access", "Responsive screens"].map((item) => <div key={item} className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-center text-xs font-semibold text-slate-700 shadow-sm">{item}</div>)}
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-20 lg:py-24">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 rounded-[34px] border border-slate-200 bg-[linear-gradient(135deg,#ffffff_0%,#F7F9FC_72%,#fff7ed_100%)] p-6 shadow-[0_24px_70px_rgba(15,23,42,0.06)] sm:p-8 lg:grid-cols-[0.72fr_1.28fr] lg:p-10">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Records you can trust</p>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl">Know what changed — and keep the history behind it.</h2>
                <p className="mt-4 text-base leading-7 text-slate-600">BrickOps is built around structured operational records instead of hidden balance edits and shared, untraceable notes.</p>
              </div>
              <div className="grid gap-x-8 sm:grid-cols-2">
                {recordPrinciples.map(([title, text]) => <div key={title} className="border-b border-slate-200 py-5 sm:[&:nth-last-child(-n+2)]:border-b-0"><FileText className="h-5 w-5 text-orange-700" /><h3 className="mt-3 font-bold text-slate-950">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></div>)}
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-[#F5F7FB] py-16 sm:py-20 lg:py-24" id="pricing-preview">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Pricing</p>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl lg:text-[44px]">Start free. Upgrade when your factory needs more.</h2>
                <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">FREE is a real ₹0 BrickOps plan with no card required. Paid pricing is shown only when the current published price is available.</p>
              </div>
              <Link href="/pricing" className="inline-flex min-h-11 items-center font-semibold text-orange-700 hover:text-orange-800">Compare all plans <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </div>
            <PublicPricing preview />
          </div>
        </section>

        <section className="py-16 sm:py-20 lg:py-24">
          <div className="mx-auto grid w-full max-w-[1120px] gap-8 px-4 sm:px-6 lg:grid-cols-[0.72fr_1.28fr] lg:px-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">FAQ</p>
              <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl">Questions before you start.</h2>
              <p className="mt-4 text-base leading-7 text-slate-600">The practical things factory owners and teams usually want to confirm before setup.</p>
            </div>
            <div className="divide-y divide-slate-200 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.05)]">
              {marketingFaqs.map((item) => (
                <details key={item.question} className="group px-5 sm:px-6">
                  <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-5 py-4 font-semibold text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-orange-100">
                    <span>{item.question}</span>
                    <span aria-hidden className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-slate-100 text-lg font-medium text-slate-500 transition group-open:rotate-45 group-open:bg-orange-50 group-open:text-orange-700">+</span>
                  </summary>
                  <p className="max-w-2xl pb-5 pr-10 text-sm leading-6 text-slate-600">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-[#0D1930] py-16 text-white sm:py-20 lg:py-24">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(233,80,14,0.28),transparent_42%)]" />
          <div className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center px-4 text-center sm:px-6 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-300">Start your factory workspace</p>
            <h2 className="mt-4 max-w-4xl text-3xl font-bold tracking-[-0.03em] sm:text-4xl lg:text-[48px] lg:leading-[1.08]">Start BrickOps free. Build the operating picture from your real factory records.</h2>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300">Create your FREE account without a card and begin setup. If you want guidance first, book a free demo and we can walk through the factory workflow.</p>
            <div className="mt-8 flex w-full max-w-xl flex-col gap-3 sm:flex-row sm:justify-center">
              <Link href="/register?plan=FREE" className="inline-flex min-h-[54px] flex-1 items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white shadow-[0_18px_40px_rgba(233,80,14,0.24)]">Start Free <ArrowRight className="ml-2 h-4 w-4" /></Link>
              <Link href="/pricing" className="inline-flex min-h-[54px] flex-1 items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-6 font-semibold text-white hover:bg-white/10">View Pricing</Link>
              <Link href="/book-demo" className="inline-flex min-h-[54px] flex-1 items-center justify-center rounded-2xl px-5 font-semibold text-slate-300 hover:text-white">Book Demo</Link>
            </div>
            <p className="mt-5 text-sm font-medium text-slate-400">FREE plan · ₹0 · No card required</p>
            {siteConfig.isWhatsappConfigured ? <a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" className="mt-3 text-sm font-semibold text-emerald-300 hover:text-emerald-200">Prefer WhatsApp? Chat with BrickOps</a> : null}
          </div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
