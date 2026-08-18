import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  Factory,
  FileText,
  HandCoins,
  Landmark,
  Smartphone,
  Users,
  WalletCards
} from "lucide-react";
import { PublicSiteShell } from "./PublicSiteShell";
import { PublicPricing } from "./PublicPricing";
import { getHomepageStructuredData, siteConfig } from "@/lib/seo/site";
import { marketingFaqs, publicFeatures } from "@/modules/marketing/public-content";

const ownerQuestions = [
  ["Production", "Aaj kitna production hua?", "See recorded daily output without waiting for a manually prepared update."],
  ["Materials", "Raw material kitna available hai?", "Connect purchases, consumption and adjustments to the current material picture."],
  ["Stock", "Finished stock kitna hai?", "Track finished brick stock from recorded production and stock movements."],
  ["Customers", "Customers se kitna lena hai?", "Keep sales, collections, advances and customer outstanding in one account history."],
  ["Vendors", "Vendors ko kitna dena hai?", "See purchase and payment history without maintaining a separate payable notebook."],
  ["Factory costs", "Labour aur expense kya pending hai?", "Keep labour activity, payments and factory expenses visible from recorded transactions."]
] as const;

const workflow = [
  { label: "Materials", icon: Boxes },
  { label: "Production", icon: Factory },
  { label: "Finished Stock", icon: Landmark },
  { label: "Sales", icon: WalletCards },
  { label: "Payments", icon: HandCoins },
  { label: "Reports", icon: BarChart3 }
] as const;

const capabilityIcons = [Factory, Boxes, WalletCards, Landmark, Users, HandCoins, BarChart3];
const moduleArt: Record<string, string> = {
  "production-management": "/marketing/production-module.svg",
  "inventory-management": "/marketing/inventory-module.svg",
  "sales-and-billing": "/marketing/sales-module.svg",
  "customer-vendor-ledgers": "/marketing/payments-module.svg",
  "expense-management": "/marketing/expenses-module.svg",
  "reports-dashboard": "/marketing/reports-module.svg"
};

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
  const featured = publicFeatures.slice(0, 3);
  const secondary = publicFeatures.slice(3);

  return (
    <PublicSiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <main className="overflow-hidden bg-white">
        <section className="relative overflow-hidden border-b border-slate-200 bg-[#FBFCFE]">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_12%_8%,rgba(233,80,14,0.14),transparent_28%),radial-gradient(circle_at_88%_18%,rgba(15,27,51,0.10),transparent_30%)]" />
          <div aria-hidden className="absolute inset-0 opacity-[0.28] [background-image:linear-gradient(rgba(15,27,51,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(15,27,51,0.04)_1px,transparent_1px)] [background-size:42px_42px]" />

          <div className="relative mx-auto grid w-full max-w-[1280px] gap-12 px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:grid-cols-[0.86fr_1.14fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-24">
            <div className="relative z-10">
              <div className="flex flex-wrap items-center gap-2">
                <p className="inline-flex rounded-full border border-orange-200 bg-white/90 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-orange-700 shadow-sm">Built for brick manufacturers</p>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />FREE plan available</span>
              </div>

              <h1 className="mt-6 max-w-[650px] text-[42px] font-bold leading-[1.02] tracking-[-0.048em] text-[#0F1B33] sm:text-[54px] lg:text-[66px]">Run your brick factory from one place.</h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600 sm:text-xl sm:leading-9">Production, materials, finished stock, sales, customer/vendor dues, labour, expenses and reports — connected around the way your plant actually works.</p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/register?plan=FREE" className="inline-flex min-h-[56px] items-center justify-center rounded-2xl bg-[#E9500E] px-7 text-base font-semibold text-white shadow-[0_20px_42px_rgba(233,80,14,0.24)] transition hover:-translate-y-0.5 hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200">Start Free <ArrowRight className="ml-2 h-5 w-5" /></Link>
                <Link href="/book-demo" className="inline-flex min-h-[56px] items-center justify-center rounded-2xl border border-slate-300 bg-white/90 px-7 text-base font-semibold text-slate-800 shadow-sm transition hover:border-slate-400 hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200">Book a Free Demo</Link>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <span className="font-semibold text-emerald-700">₹0 FREE plan · no card required</span>
                <Link href="/pricing" className="inline-flex items-center font-semibold text-orange-700 hover:text-orange-800">See paid plans <ArrowRight className="ml-1 h-4 w-4" /></Link>
              </div>

              <ul className="mt-8 grid gap-3 border-t border-slate-200 pt-6 text-sm text-slate-600 sm:grid-cols-3">
                {["Mobile friendly", "Role-based access", "Plant-level records"].map((item) => <li key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 flex-none text-emerald-600" />{item}</li>)}
              </ul>
            </div>

            <div className="relative lg:pl-4">
              <div aria-hidden className="absolute -inset-8 rounded-[48px] bg-[radial-gradient(circle,rgba(233,80,14,0.16),transparent_62%)] blur-2xl" />
              <div className="relative rounded-[34px] border border-white/80 bg-white/90 p-2.5 shadow-[0_40px_100px_rgba(15,27,51,0.18)] backdrop-blur">
                <div className="flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-500" />BrickOps operating picture</span>
                  <span className="hidden sm:inline">Production · Stock · Dues · Reports</span>
                </div>
                <Image src="/marketing/dashboard_img.png" width={1600} height={1000} priority sizes="(max-width: 1024px) 100vw, 58vw" alt="Sanitized BrickOps dashboard showing production, stock and account summaries" className="h-auto w-full rounded-[26px] border border-slate-100" />
              </div>

              <div className="relative mt-4 grid grid-cols-3 gap-2 sm:gap-3 lg:absolute lg:-bottom-7 lg:left-12 lg:right-2">
                {[
                  ["Production", "Recorded"],
                  ["Stock", "Connected"],
                  ["Dues", "Visible"]
                ].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-3 shadow-[0_14px_35px_rgba(15,23,42,0.12)] backdrop-blur sm:px-4"><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></div>)}
              </div>
            </div>
          </div>
        </section>

        <section className="relative z-10 border-b border-slate-200 bg-white">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-7 sm:px-6 lg:px-8">
            <p className="mb-5 text-center text-xs font-bold uppercase tracking-[0.18em] text-slate-400">One connected factory flow</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {workflow.map(({ label, icon: Icon }, index) => (
                <div key={label} className="group relative flex min-h-[72px] items-center gap-3 rounded-2xl border border-slate-200 bg-[#FAFBFD] px-4 transition hover:border-orange-200 hover:bg-orange-50/40">
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-white text-orange-700 shadow-sm ring-1 ring-slate-200"><Icon className="h-4 w-4" /></span>
                  <span className="text-sm font-semibold text-slate-800">{label}</span>
                  {index < workflow.length - 1 ? <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 text-slate-300 lg:block" /> : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#F5F7FB] py-16 sm:py-20 lg:py-24">
          <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-start lg:px-8">
            <div className="lg:sticky lg:top-28">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Questions owners ask every day</p>
              <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl lg:text-[44px] lg:leading-[1.08]">Stop joining five different records to answer one factory question.</h2>
              <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">BrickOps connects the transactions your team records so production, stock, dues and factory costs can be reviewed from one operating picture.</p>

              <div className="mt-8 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_22px_60px_rgba(15,23,42,0.06)]">
                <div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Before</p><p className="mt-2 text-sm leading-6 text-slate-600">Registers · Excel · WhatsApp updates · separate payment notes · manually compiled reports</p></div>
                <div className="bg-[linear-gradient(135deg,#fff7ed_0%,#ffffff_80%)] px-5 py-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">With BrickOps</p><p className="mt-2 text-sm font-medium leading-6 text-slate-700">Connected operating records · plant-level stock · customer/vendor accounts · role-aware dashboards · structured reports</p></div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {ownerQuestions.map(([category, title, description], index) => (
                <article key={title} className={`group rounded-[26px] border border-slate-200 bg-white p-5 shadow-[0_12px_35px_rgba(15,23,42,0.035)] transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_20px_45px_rgba(15,23,42,0.07)] ${index === 0 || index === 5 ? "sm:col-span-2" : ""}`}>
                  <div className="flex items-start justify-between gap-4">
                    <span className="rounded-full bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-orange-700">{category}</span>
                    <span className="text-xs font-bold text-slate-300">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 text-xl font-bold tracking-tight text-slate-950">{title}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-20 lg:py-24" id="features">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">See the product, not just a feature list</p>
                <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-4xl lg:text-[44px]">A connected operating system for the work your plant already does.</h2>
                <p className="mt-4 text-base leading-7 text-slate-600">Start with daily records. BrickOps connects what happens next across materials, stock, sales, accounts and management reporting.</p>
              </div>
              <Link href="/features" className="inline-flex min-h-11 items-center font-semibold text-orange-700 hover:text-orange-800">Explore all capabilities <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </div>

            <div className="mt-10 grid gap-5 lg:grid-cols-12">
              {featured.map((feature, index) => {
                const Icon = capabilityIcons[index];
                const art = moduleArt[feature.slug];
                const isPrimary = index === 0;
                return (
                  <Link key={feature.slug} href={`/features/${feature.slug}`} className={`group relative overflow-hidden rounded-[32px] border border-slate-200 transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-[0_28px_70px_rgba(15,23,42,0.10)] ${isPrimary ? "bg-[#0F1B33] text-white lg:col-span-7" : "bg-[#F8FAFC] lg:col-span-5"}`}>
                    <div className={`grid min-h-full ${isPrimary ? "lg:grid-cols-[0.9fr_1.1fr]" : "grid-rows-[auto_1fr]"}`}>
                      <div className="p-6 sm:p-7 lg:p-8">
                        <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${isPrimary ? "bg-white/10 text-orange-300 ring-1 ring-white/10" : "bg-white text-orange-700 shadow-sm ring-1 ring-slate-200"}`}><Icon className="h-5 w-5" /></span>
                        <p className={`mt-6 text-xs font-bold uppercase tracking-[0.16em] ${isPrimary ? "text-orange-300" : "text-orange-700"}`}>{feature.eyebrow}</p>
                        <h3 className={`mt-2 text-2xl font-bold tracking-tight ${isPrimary ? "text-white" : "text-slate-950"}`}>{feature.title}</h3>
                        <p className={`mt-3 text-sm leading-6 ${isPrimary ? "text-slate-300" : "text-slate-600"}`}>{feature.description}</p>
                        <span className={`mt-6 inline-flex items-center text-sm font-semibold ${isPrimary ? "text-orange-300" : "text-orange-700"}`}>Explore workflow <ArrowRight className="ml-1 h-4 w-4 transition group-hover:translate-x-1" /></span>
                      </div>
                      <div className={`relative min-h-[220px] overflow-hidden ${isPrimary ? "bg-white/5 p-4 lg:self-end" : "border-t border-slate-200 bg-white p-4"}`}>
                        {art ? <Image src={art} alt={`${feature.eyebrow} interface illustration`} width={900} height={560} className="h-full max-h-[300px] w-full rounded-2xl object-cover object-top" /> : null}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {secondary.map((feature, index) => {
                const Icon = capabilityIcons[(index + 3) % capabilityIcons.length];
                return (
                  <Link key={feature.slug} href={`/features/${feature.slug}`} className="group flex min-h-[230px] flex-col rounded-[26px] border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_18px_45px_rgba(15,23,42,0.07)]">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700"><Icon className="h-4.5 w-4.5" /></span>
                    <h3 className="mt-5 text-lg font-bold text-slate-950">{feature.eyebrow}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{feature.description}</p>
                    <span className="mt-auto pt-5 text-sm font-semibold text-orange-700">View feature <ArrowRight className="ml-1 inline h-4 w-4 transition group-hover:translate-x-1" /></span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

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
