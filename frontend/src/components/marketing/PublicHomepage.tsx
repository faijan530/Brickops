import Image from "next/image";
import Link from "next/link";
import { BarChart3, Boxes, Factory, FileText, HandCoins, Landmark, Smartphone, Users, WalletCards, ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicSiteShell } from "./PublicSiteShell";
import { PublicPricing } from "./PublicPricing";
import { getHomepageStructuredData, siteConfig } from "@/lib/seo/site";
import { marketingFaqs, publicFeatures } from "@/modules/marketing/public-content";

const painPoints = [
  ["Aaj kitna production hua?", "See recorded daily output and the production picture without waiting for a manually prepared update."],
  ["Raw material kitna available hai?", "Connect purchases, consumption and adjustments so material availability is easier to verify."],
  ["Finished stock kitna hai?", "Track finished brick stock from recorded production and stock movements."],
  ["Customers se kitna lena hai?", "Keep sales, collections, advances and customer outstanding in one account history."],
  ["Vendors ko kitna dena hai?", "See purchase and payment history without maintaining a separate payable notebook."],
  ["Labour aur expense kya pending hai?", "Keep labour activity, payments and factory expenses visible from recorded transactions."]
] as const;

const capabilityIcons = [Factory, Boxes, WalletCards, Landmark, Users, HandCoins, BarChart3];

export function PublicHomepage() {
  const structuredData = getHomepageStructuredData();
  return (
    <PublicSiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <main>
        <section className="relative overflow-hidden border-b border-slate-200 bg-[radial-gradient(circle_at_10%_5%,rgba(233,80,14,0.13),transparent_26%),radial-gradient(circle_at_90%_15%,rgba(15,27,51,0.08),transparent_26%),linear-gradient(180deg,#fff_0%,#f7f9fc_100%)]">
          <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-8 lg:py-24">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="inline-flex rounded-full border border-orange-200 bg-orange-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Built for Brick Manufacturers</p>
                <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">FREE plan available</span>
              </div>
              <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-[-0.045em] text-[#0F1B33] sm:text-5xl lg:text-[60px]">Run your brick factory from one simple platform</h1>
              <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">Manage production, raw materials, finished stock, sales, customer/vendor dues, labour, expenses and reports without depending on scattered registers, Excel files and WhatsApp updates.</p>
              <p className="mt-3 text-base font-semibold text-[#14213A]">Know what is happening in your brick plant — from production to payments.</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link href="/register?plan=FREE" className="inline-flex min-h-[54px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white shadow-[0_18px_40px_rgba(233,80,14,0.22)] transition hover:-translate-y-0.5 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200">Start Free <ArrowRight className="ml-2 h-5 w-5" /></Link>
                <Link href="/book-demo" className="inline-flex min-h-[54px] items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200">Book a Free Demo</Link>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="font-semibold text-emerald-700">No card required for FREE.</span>
                <Link href="/pricing" className="inline-flex items-center font-semibold text-orange-700">View Pricing <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </div>
              <ul className="mt-7 grid gap-3 text-sm text-slate-600 sm:grid-cols-3">
                {["FREE plan available", "Mobile friendly", "Role-based access"].map((item) => <li key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 flex-none text-emerald-600" />{item}</li>)}
              </ul>
            </div>
            <div className="relative">
              <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white p-2 shadow-[0_36px_90px_rgba(15,27,51,0.14)]">
                <Image src="/marketing/dashboard_img.png" width={1600} height={1000} priority sizes="(max-width: 1024px) 100vw, 55vw" alt="Sanitized BrickOps dashboard showing production, stock and account summaries" className="h-auto w-full rounded-[22px]" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:absolute lg:-bottom-8 lg:left-5 lg:right-5">
                {["Production", "Stock", "Customer Dues", "Vendor Dues"].map((item) => <div key={item} className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-center text-xs font-semibold text-slate-700 shadow-lg">{item}</div>)}
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-slate-200 bg-white py-7">
          <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 text-sm font-semibold text-slate-600 sm:px-6 lg:px-8">
            <span>Designed for fly ash, red brick and concrete brick manufacturers</span>
            <span className="hidden text-slate-300 md:inline">•</span><span>Plant-level operations</span>
            <span className="hidden text-slate-300 md:inline">•</span><span>Operational reports</span>
            <span className="hidden text-slate-300 md:inline">•</span><span>Audit-friendly records</span>
          </div>
        </section>

        <section className="bg-[#F7F9FC] py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Questions owners ask every day</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0F1B33] sm:text-4xl">Your factory should not need five different places to answer one business question</h2><p className="mt-4 text-base leading-7 text-slate-600">BrickOps connects operational records so the owner can understand the plant from the transactions the team already records.</p></div>
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{painPoints.map(([title, description]) => <article key={title} className="rounded-3xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.06)]"><h3 className="text-lg font-bold text-slate-950">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p></article>)}</div>
            <div className="mt-8 grid gap-4 rounded-3xl border border-slate-200 bg-white p-5 sm:grid-cols-2 sm:p-7"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Before BrickOps</p><p className="mt-3 text-sm leading-7 text-slate-600">Registers · Excel files · WhatsApp updates · separate payment notes · manually compiled reports</p></div><div><p className="text-xs font-bold uppercase tracking-wider text-orange-700">With BrickOps</p><p className="mt-3 text-sm leading-7 text-slate-700">Connected operating records · plant-level stock · customer/vendor accounts · role-aware dashboard · structured reports</p></div></div>
          </div>
        </section>

        <section className="py-16 sm:py-20" id="features">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Connected factory workflow</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0F1B33] sm:text-4xl">One system for the work your brick plant already does every day</h2><p className="mt-4 text-base leading-7 text-slate-600">BrickOps follows the operational flow rather than forcing the factory into generic accounting screens.</p></div>
            <div className="mt-9 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{publicFeatures.map((feature, index) => { const Icon = capabilityIcons[index % capabilityIcons.length]; return <Link key={feature.slug} href={`/features/${feature.slug}`} className="group rounded-3xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-[0_20px_50px_rgba(15,23,42,0.08)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"><span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-orange-700"><Icon className="h-5 w-5" /></span><h3 className="mt-5 text-xl font-bold text-slate-950">{feature.eyebrow}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{feature.description}</p><span className="mt-5 inline-flex items-center text-sm font-semibold text-orange-700">Explore feature <ArrowRight className="ml-1 h-4 w-4 transition group-hover:translate-x-1" /></span></Link>; })}</div>
            <Link href="/features" className="mt-7 inline-flex min-h-11 items-center font-semibold text-orange-700">View all BrickOps capabilities <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-[#0F1B33] py-16 text-white sm:py-20" id="how-it-works">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-300">How it works</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">Start with the factory you already run</h2><p className="mt-4 text-base leading-7 text-slate-300">Configure the basics once, record real daily operations, then use the resulting stock, account and reporting picture.</p></div><div className="mt-9 grid gap-4 md:grid-cols-3">{[["1", "Configure your factory", "Add plants, materials, units, brick sizes, categories and authorized users."], ["2", "Record daily operations", "Capture purchases, production, sales, payments, stock adjustments, labour and expenses."], ["3", "Review and act", "Use stock, dues, operational alerts, dashboards and reports to decide what needs attention."]].map(([number, title, text]) => <article key={number} className="rounded-3xl border border-white/15 bg-white/5 p-6"><span className="text-sm font-bold text-orange-300">STEP {number}</span><h3 className="mt-3 text-xl font-bold">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-300">{text}</p></article>)}</div><div className="mt-7 flex flex-col gap-3 sm:flex-row"><Link href="/register?plan=FREE" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-5 font-semibold text-white">Start Free</Link><Link href="/book-demo" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-white/20 px-5 font-semibold text-white">Need help? Book Demo</Link></div></div>
        </section>

        <section className="py-16 sm:py-20" id="for-roles">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">For your team</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33] sm:text-4xl">The right view for every factory responsibility</h2></div><div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[["Owner", "Production, stock, dues, expenses and management reports."], ["Plant Manager", "Production, materials, stock movement, damage and plant activity."], ["Accountant", "Payments, invoices, customer/vendor ledgers and expenses."], ["Sales Team", "Sales records, customer collections, outstanding and invoices."]].map(([role, text]) => <article key={role} className="rounded-3xl border border-slate-200 bg-[#F7F9FC] p-5"><Users className="h-5 w-5 text-orange-700" /><h3 className="mt-4 text-lg font-bold text-slate-950">{role}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}</div></div>
        </section>

        <section className="border-y border-slate-200 bg-[#F7F9FC] py-16 sm:py-20">
          <div className="mx-auto grid w-full max-w-[1240px] gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8"><div><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Mobile-first practicality</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33] sm:text-4xl">Record factory work from the plant, office or phone</h2><p className="mt-4 text-base leading-7 text-slate-600">BrickOps screens are responsive and designed for teams who may not sit in front of a desktop all day. Role-based access keeps the interface focused on the work each user performs.</p><ul className="mt-6 space-y-3 text-sm text-slate-700">{["Responsive mobile and desktop screens", "Large practical touch targets", "Role-specific access", "Clear loading, validation and error feedback"].map((item) => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 flex-none text-emerald-600" />{item}</li>)}</ul></div><div className="mx-auto w-full max-w-md rounded-[36px] border border-slate-200 bg-white p-5 shadow-xl"><Smartphone className="h-8 w-8 text-orange-700" /><Image src="/marketing/mobile-experience.svg" alt="BrickOps mobile interface preview" width={800} height={1000} sizes="(max-width: 1024px) 90vw, 420px" className="mt-4 h-auto w-full rounded-2xl" /></div></div>
        </section>

        <section className="py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><div className="max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Built for real records</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33] sm:text-4xl">Operational visibility without absolute promises</h2></div><div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[["Role-based access", "Users see actions and data allowed for their assigned responsibilities."], ["Plant-level scope", "Operational records remain connected to the relevant plant and authorized users."], ["Ledger history", "Important financial and stock movements maintain transaction history rather than silent balance edits."], ["Reversal-aware flows", "Posted history is corrected through controlled reversals where supported instead of deleting evidence."]].map(([title, text]) => <article key={title} className="rounded-3xl border border-slate-200 p-5"><FileText className="h-5 w-5 text-orange-700" /><h3 className="mt-4 font-bold text-slate-950">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}</div></div>
        </section>

        <section className="border-y border-slate-200 bg-[#F7F9FC] py-16 sm:py-20" id="pricing-preview">
          <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8"><div className="mb-8 max-w-3xl"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Pricing</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33] sm:text-4xl">Start free. Upgrade when your factory needs more.</h2><p className="mt-4 text-base leading-7 text-slate-600">FREE is a real BrickOps plan with no card required. Paid plans use the current public price published by the billing system, with monthly or annual checkout where available.</p></div><PublicPricing preview /><Link href="/pricing" className="mt-6 inline-flex min-h-11 items-center font-semibold text-orange-700">Compare all plans <ArrowRight className="ml-2 h-4 w-4" /></Link></div>
        </section>

        <section className="py-16 sm:py-20">
          <div className="mx-auto w-full max-w-[900px] px-4 sm:px-6 lg:px-8"><div className="text-center"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">FAQ</p><h2 className="mt-3 text-3xl font-bold text-[#0F1B33] sm:text-4xl">Common questions before you start</h2></div><div className="mt-8 space-y-3">{marketingFaqs.map((item) => <details key={item.question} className="group rounded-2xl border border-slate-200 bg-white p-5"><summary className="cursor-pointer list-none font-semibold text-slate-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100">{item.question}</summary><p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p></details>)}</div></div>
        </section>

        <section className="bg-[#0F1B33] py-16 text-white sm:py-20">
          <div className="mx-auto flex w-full max-w-[1000px] flex-col items-center px-4 text-center sm:px-6 lg:px-8"><p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-300">Start your factory workspace</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">Start BrickOps free. Upgrade only when you need more.</h2><p className="mt-4 max-w-2xl text-base leading-7 text-slate-300">Create your FREE account without a card and begin setup immediately. If you want guidance first, a free demo and WhatsApp/contact path remain available.</p><div className="mt-7 flex flex-col gap-3 sm:flex-row"><Link href="/register?plan=FREE" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-semibold text-white">Start Free</Link><Link href="/pricing" className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-white/25 px-6 font-semibold text-white">View Pricing</Link><Link href="/book-demo" className="inline-flex min-h-[52px] items-center justify-center px-4 font-semibold text-slate-300">Book Demo</Link></div>{siteConfig.isWhatsappConfigured ? <a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" className="mt-4 text-sm font-semibold text-emerald-300">Prefer WhatsApp? Chat with BrickOps</a> : null}</div>
        </section>
      </main>
    </PublicSiteShell>
  );
}
