import Link from "next/link";
import Image from "next/image";
import Script from "next/script";
import type { ComponentType } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BookOpenText,
  BriefcaseBusiness,
  Building2,
  ChartColumnBig,
  ClipboardList,
  Factory,
  Landmark,
  Layers3,
  PackageCheck,
  PhoneCall,
  CirclePlay,
  ShoppingCart,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
  Users
} from "lucide-react";
import { FAQAccordion } from "./FAQAccordion";
import { MarketingHeader } from "./MarketingHeader";
import { MarketingImageFrame } from "./MarketingImageFrame";
import { ProductTour } from "./ProductTour";
import { RoleBenefits } from "./RoleBenefits";
import { WorkflowExplorer } from "./WorkflowExplorer";
import { getHomepageStructuredData, siteConfig } from "@/lib/seo/site";
import { marketingContent } from "@/modules/marketing/content";

const problemIcons = [PackageCheck, ChartColumnBig, Landmark, PhoneCall];
const reliabilityIcons = [ShieldCheck, ClipboardList, Building2, BadgeCheck];
const problemCards = [
  {
    id: "01",
    title: "Stock Confusion",
    description: "Raw-material and finished-brick quantities often do not match physical stock.",
    impact: "Purchase and production planning becomes difficult.",
    icon: PackageCheck,
    cardClass:
      "border-orange-100/90 bg-[linear-gradient(180deg,rgba(255,247,237,0.58)_0%,rgba(255,255,255,0.98)_54%)] hover:border-orange-300/90 hover:shadow-[0_24px_54px_rgba(249,115,22,0.12)] focus-visible:ring-orange-100",
    badgeClass: "border-orange-100 bg-orange-50 text-orange-700",
    iconWrapClass: "bg-orange-50 text-orange-600 shadow-[0_18px_38px_rgba(249,115,22,0.16)]",
    linkClass: "text-orange-600",
    glowClass: "bg-orange-100/70"
  },
  {
    id: "02",
    title: "Production Visibility",
    description: "Owners cannot easily compare production, consumption and damaged stock.",
    impact: "Unclear production data leads to wrong decisions.",
    icon: ChartColumnBig,
    cardClass:
      "border-blue-100/90 bg-[linear-gradient(180deg,rgba(239,246,255,0.58)_0%,rgba(255,255,255,0.98)_54%)] hover:border-blue-300/90 hover:shadow-[0_24px_54px_rgba(59,130,246,0.12)] focus-visible:ring-blue-100",
    badgeClass: "border-blue-100 bg-blue-50 text-blue-700",
    iconWrapClass: "bg-blue-50 text-blue-600 shadow-[0_18px_38px_rgba(59,130,246,0.16)]",
    linkClass: "text-blue-600",
    glowClass: "bg-blue-100/70"
  },
  {
    id: "03",
    title: "Payment Tracking",
    description: "Customer dues and vendor payments remain spread across registers and messages.",
    impact: "Cash flow visibility suffers and follow-ups get missed.",
    icon: Landmark,
    cardClass:
      "border-rose-100/90 bg-[linear-gradient(180deg,rgba(255,241,242,0.62)_0%,rgba(255,255,255,0.98)_54%)] hover:border-rose-300/90 hover:shadow-[0_24px_54px_rgba(244,63,94,0.12)] focus-visible:ring-rose-100",
    badgeClass: "border-rose-100 bg-rose-50 text-rose-700",
    iconWrapClass: "bg-rose-50 text-rose-600 shadow-[0_18px_38px_rgba(244,63,94,0.16)]",
    linkClass: "text-rose-600",
    glowClass: "bg-rose-100/70"
  },
  {
    id: "04",
    title: "Delayed Reporting",
    description: "Management depends on calls and manual updates for daily factory information.",
    impact: "Reports are late, decisions are slow and opportunities are lost.",
    icon: PhoneCall,
    cardClass:
      "border-violet-100/90 bg-[linear-gradient(180deg,rgba(245,243,255,0.62)_0%,rgba(255,255,255,0.98)_54%)] hover:border-violet-300/90 hover:shadow-[0_24px_54px_rgba(139,92,246,0.12)] focus-visible:ring-violet-100",
    badgeClass: "border-violet-100 bg-violet-50 text-violet-700",
    iconWrapClass: "bg-violet-50 text-violet-600 shadow-[0_18px_38px_rgba(139,92,246,0.16)]",
    linkClass: "text-violet-600",
    glowClass: "bg-violet-100/70"
  }
] as const;
const workflowSteps = [
  { label: "Purchase", icon: ClipboardList, tone: "orange" },
  { label: "Stock", icon: PackageCheck, tone: "orange" },
  { label: "Production", icon: Factory, tone: "blue" },
  { label: "Sales", icon: ShoppingCart, tone: "emerald" },
  { label: "Payments", icon: Landmark, tone: "rose" }
] as const;
const trustBenefitCards = [
  {
    id: "01",
    title: "Mobile Friendly",
    description: "Use BrickOps on desktop, tablet, and mobile from the factory floor or office.",
    href: "#mobile-experience",
    icon: MonitorSmartphone,
    accent: "blue",
    cardClass:
      "border-blue-100/80 bg-[linear-gradient(180deg,rgba(239,246,255,0.58)_0%,rgba(255,255,255,0.98)_52%)] hover:border-blue-300/90 hover:shadow-[0_22px_44px_rgba(59,130,246,0.12)] focus-visible:ring-blue-100",
    badgeClass: "border-blue-100 bg-blue-50 text-blue-700",
    iconWrapClass: "bg-blue-50 text-blue-600 shadow-[0_16px_36px_rgba(59,130,246,0.16)]",
    iconSparkClass: "text-blue-400/80",
    linkClass: "text-blue-600 group-hover:text-blue-700",
    glowClass: "bg-blue-100/60"
  },
  {
    id: "02",
    title: "Real-Time Visibility",
    description: "Quickly check production, stock, dues, and expenses without chasing updates.",
    href: "#workflow",
    icon: ChartColumnBig,
    accent: "emerald",
    cardClass:
      "border-emerald-100/80 bg-[linear-gradient(180deg,rgba(236,253,245,0.6)_0%,rgba(255,255,255,0.98)_52%)] hover:border-emerald-300/90 hover:shadow-[0_22px_44px_rgba(16,185,129,0.12)] focus-visible:ring-emerald-100",
    badgeClass: "border-emerald-100 bg-emerald-50 text-emerald-700",
    iconWrapClass: "bg-emerald-50 text-emerald-600 shadow-[0_16px_36px_rgba(16,185,129,0.16)]",
    iconSparkClass: "text-emerald-400/80",
    linkClass: "text-emerald-600 group-hover:text-emerald-700",
    glowClass: "bg-emerald-100/60"
  },
  {
    id: "03",
    title: "Operational Reports",
    description: "Review clear daily and monthly business reports with less manual consolidation.",
    href: "#product-tour",
    icon: ClipboardList,
    accent: "violet",
    cardClass:
      "border-violet-100/80 bg-[linear-gradient(180deg,rgba(245,243,255,0.62)_0%,rgba(255,255,255,0.98)_52%)] hover:border-violet-300/90 hover:shadow-[0_22px_44px_rgba(139,92,246,0.12)] focus-visible:ring-violet-100",
    badgeClass: "border-violet-100 bg-violet-50 text-violet-700",
    iconWrapClass: "bg-violet-50 text-violet-600 shadow-[0_16px_36px_rgba(139,92,246,0.16)]",
    iconSparkClass: "text-violet-400/80",
    linkClass: "text-violet-600 group-hover:text-violet-700",
    glowClass: "bg-violet-100/60"
  },
  {
    id: "04",
    title: "Easy Factory Setup",
    description: "Configure materials, brick sizes, users, and workflows without a heavy rollout.",
    href: "#how-it-works",
    icon: Factory,
    accent: "orange",
    cardClass:
      "border-orange-100/80 bg-[linear-gradient(180deg,rgba(255,247,237,0.62)_0%,rgba(255,255,255,0.98)_52%)] hover:border-orange-300/90 hover:shadow-[0_22px_44px_rgba(249,115,22,0.13)] focus-visible:ring-orange-100",
    badgeClass: "border-orange-100 bg-orange-50 text-orange-700",
    iconWrapClass: "bg-orange-50 text-orange-600 shadow-[0_16px_36px_rgba(249,115,22,0.16)]",
    iconSparkClass: "text-orange-400/80",
    linkClass: "text-orange-600 group-hover:text-orange-700",
    glowClass: "bg-orange-100/60"
  }
] as const;

export function MarketingHomepage() {
  const structuredData = getHomepageStructuredData();

  return (
    <>
      <Script id="brickops-homepage-jsonld" type="application/ld+json">
        {JSON.stringify(structuredData)}
      </Script>

      <div className="relative overflow-x-clip">
        <AnnouncementStrip />
        <MarketingHeader
          demoHref={siteConfig.demoHref}
          loginHref={siteConfig.loginHref}
          navigation={marketingContent.header.navigation}
        />

        <main className="pb-24 lg:pb-0">
          <HeroSection />
          <TrustStrip />
          <ProblemSection />
          <BeforeAfterSection />
          <WorkflowSection />
          <ProductTourSection />
          <FeatureShowcase />
          <RoleSection />
          <HowItWorksSection />
          <MobileExperienceSection />
          <ReliabilitySection />
          <PricingSection />
          <FAQSection />
          <FinalCTASection />
        </main>

        <MarketingFooter />
        <StickyMobileCta />
      </div>
    </>
  );
}

function AnnouncementStrip() {
  return (
    <div className="border-b border-slate-200 bg-slate-950 text-white">
      <div className="mx-auto flex w-full max-w-[1240px] flex-col items-center justify-between gap-2 px-4 py-3 text-center sm:flex-row sm:px-6 lg:px-8">
        <p className="text-sm font-medium text-slate-200">
          <span className="font-semibold text-white">{marketingContent.announcement.label}</span>
          <span className="mx-2 hidden text-slate-500 sm:inline">|</span>
          {marketingContent.announcement.text}
        </p>
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-orange-300 transition hover:text-orange-200" href={marketingContent.announcement.href}>
          <span>Book a free demo</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function HeroSection() {
  return (
    <section
      className="relative overflow-x-clip border-b border-slate-200 bg-[radial-gradient(circle_at_top_left,rgba(249,115,22,0.12),transparent_26%),radial-gradient(circle_at_84%_14%,rgba(15,23,42,0.08),transparent_24%),linear-gradient(180deg,#fffdf9_0%,#ffffff_42%,#f8fafc_100%)]"
      id="hero"
    >
      <div className="absolute inset-x-0 top-0 h-24 bg-[linear-gradient(180deg,rgba(15,23,42,0.05),transparent)]" />
      <div className="mx-auto grid w-full max-w-[1440px] gap-8 px-4 pb-12 pt-10 sm:px-6 md:pb-14 md:pt-14 lg:gap-10 xl:grid-cols-[minmax(0,45fr)_minmax(0,55fr)] xl:items-start xl:px-8">
        <div className="relative z-10 flex max-w-[620px] flex-col justify-center xl:pr-6">
          <span className="inline-flex w-fit rounded-full border border-orange-200 bg-white/90 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#C2410C] shadow-[0_10px_30px_rgba(249,115,22,0.10)] sm:text-sm">
            {marketingContent.hero.eyebrow}
          </span>
          <h1 className="mt-5 max-w-[620px] text-[2.85rem] font-semibold leading-[1.06] tracking-[-0.04em] text-[#0F172A] sm:text-5xl xl:text-[56px] xl:leading-[1.05]">
            Brick Factory Management Software{" "}
            <span className="text-[#F26A1B]">for Production, Stock, Sales and Payments</span>
          </h1>
          <p className="mt-4 max-w-[36rem] text-base leading-8 text-slate-600 sm:text-[1.05rem]">
            {marketingContent.hero.description}
          </p>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row">
            <Link
              className="inline-flex min-h-[56px] items-center justify-center rounded-2xl bg-[#F97316] px-7 text-base font-semibold text-white shadow-[0_20px_40px_rgba(249,115,22,0.24)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              data-track="hero-demo-click"
              href={siteConfig.demoHref}
            >
              Book a Free Demo
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
            <Link
              className="inline-flex min-h-[56px] items-center justify-center gap-3 rounded-2xl border border-orange-200 bg-white px-7 text-base font-semibold text-[#F97316] transition duration-200 hover:-translate-y-0.5 hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
              href="#how-it-works"
            >
              <CirclePlay className="h-5 w-5" />
              See How It Works
            </Link>
          </div>
          <ul className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {marketingContent.hero.trustPoints.map((point) => (
              <li
                className="flex items-start gap-3 rounded-xl px-1 py-2 text-sm font-medium leading-6 text-slate-700"
                key={point}
              >
                <HeroTrustIcon point={point} />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex w-full items-start self-start pt-1 md:pt-0 xl:-mt-1 xl:self-stretch xl:items-stretch xl:justify-end">
          <div className="w-full max-w-[940px] self-start md:max-w-[1020px] xl:flex xl:h-full xl:w-[130%] xl:max-w-none xl:self-stretch">
            <div className="overflow-hidden rounded-[24px] border border-slate-200/90 bg-white shadow-[0_16px_36px_rgba(15,23,42,0.09)] xl:flex xl:h-full xl:w-full xl:items-center">
              <Image
                alt="BrickOps dashboard hero preview"
                className="h-auto w-full object-contain xl:h-full xl:w-full xl:object-contain"
                height={972}
                priority
                sizes="(max-width: 767px) 100vw, (max-width: 1279px) min(100vw-2rem, 1020px), 1120px"
                src="/marketing/dashboard_img.png"
                width={1536}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroTrustIcon({ point }: { point: string }) {
  if (point.includes("mobile")) {
    return (
      <span className="mt-0.5 inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#4F6EF7]">
        <MonitorSmartphone className="h-4.5 w-4.5" />
      </span>
    );
  }
  if (point.includes("Role-based")) {
    return (
      <span className="mt-0.5 inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[#4F6EF7]">
        <ShieldCheck className="h-4.5 w-4.5" />
      </span>
    );
  }
  return (
    <span className="mt-0.5 inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-emerald-50 text-[#16A34A]">
      <Factory className="h-4.5 w-4.5" />
    </span>
  );
}

function TrustStrip() {
  return (
    <section className="overflow-x-clip border-b border-slate-200 bg-white">
      <div className="mx-auto w-full max-w-[1480px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="relative overflow-hidden rounded-[32px] border border-slate-200 bg-[radial-gradient(circle_at_top_right,rgba(249,115,22,0.10),transparent_18%),radial-gradient(circle_at_top_left,rgba(59,130,246,0.08),transparent_18%),linear-gradient(180deg,#ffffff_0%,#fbfcff_100%)] px-5 py-8 shadow-[0_20px_50px_rgba(15,23,42,0.07)] sm:px-8 sm:py-10 lg:px-10">
          <div className="pointer-events-none absolute left-6 top-12 h-28 w-28 rounded-full bg-blue-50/80 blur-2xl" />
          <div className="pointer-events-none absolute right-6 top-0 h-32 w-32 rounded-full bg-orange-50/80 blur-2xl" />
          <div className="pointer-events-none absolute left-10 top-12 hidden h-28 w-28 bg-[radial-gradient(circle,#bfdbfe_1.8px,transparent_1.8px)] bg-[size:16px_16px] opacity-70 lg:block" />
          <div className="pointer-events-none absolute bottom-10 right-0 hidden h-36 w-28 bg-[radial-gradient(circle,#fed7aa_1.8px,transparent_1.8px)] bg-[size:14px_14px] opacity-60 lg:block" />

          <div className="relative z-10 mx-auto max-w-4xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C2410C] sm:text-sm">Trusted by brick manufacturers</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl lg:text-5xl">
              {marketingContent.trustStrip.title}
            </h2>
            <p className="mx-auto mt-4 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
              {marketingContent.trustStrip.description}
            </p>
          </div>

          <div className="relative z-10 mt-8 grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
            {trustBenefitCards.map((card) => {
              const Icon = card.icon;

              return (
                <Link
                  className={`group relative flex min-h-[320px] flex-col rounded-[28px] border p-6 text-left shadow-[0_16px_40px_rgba(15,23,42,0.06)] transition duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none hover:-translate-y-1 hover:shadow-[0_28px_56px_rgba(15,23,42,0.10)] focus-visible:outline-none focus-visible:ring-4 ${card.cardClass}`}
                  href={card.href}
                  key={card.id}
                >
                  <div className={`pointer-events-none absolute inset-x-10 top-0 h-20 rounded-full blur-2xl opacity-0 transition duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 ${card.glowClass}`} />
                  <div className="relative z-10 flex h-full flex-col">
                    <span className={`inline-flex min-h-[44px] w-fit items-center rounded-2xl border px-4 text-xl font-semibold ${card.badgeClass}`}>
                      {card.id}
                    </span>

                    <div className="mt-6 flex items-start justify-between gap-4">
                      <div className={`relative inline-flex h-28 w-28 items-center justify-center rounded-[28px] border border-white/70 transition duration-300 group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transform-none ${card.iconWrapClass}`}>
                        <Icon className="h-12 w-12" />
                        <span className={`absolute -right-4 top-3 text-2xl transition duration-300 group-hover:translate-x-1 group-focus-visible:translate-x-1 ${card.iconSparkClass}`}>
                          ✦
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-8 text-[1.95rem] font-semibold tracking-tight text-[#0F172A]">{card.title}</h3>
                    <p className="mt-4 text-base leading-8 text-slate-600">{card.description}</p>

                    <span
                      className={`mt-auto inline-flex min-h-[44px] items-center gap-3 pt-8 text-lg font-semibold transition duration-300 ${card.linkClass}`}
                    >
                      <span>Learn more</span>
                      <ArrowRight className="h-5 w-5 transition duration-300 group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transform-none" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function ProblemSection() {
  return (
    <section className="overflow-x-clip">
      <div className="mx-auto w-full max-w-[1480px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] xl:items-start">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#C2410C]">Factory Problems</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight text-[#0F172A] sm:text-5xl lg:text-[4rem] lg:leading-[1.04]">
              Still Managing Your Factory with Registers, Excel and WhatsApp?
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">
              When production, stock, sales and payments are recorded in different places, mistakes increase and daily decisions become difficult.
            </p>
          </div>

          <div className="relative overflow-hidden rounded-[28px] border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#fbfcff_100%)] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.07)] sm:p-6">
            <div className="grid grid-cols-5 gap-2 sm:gap-4">
              {workflowSteps.map((step, index) => {
                const Icon = step.icon;
                const toneClasses =
                  step.tone === "orange"
                    ? "bg-orange-50 text-orange-600"
                    : step.tone === "blue"
                      ? "bg-blue-50 text-blue-600"
                      : step.tone === "emerald"
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-rose-50 text-rose-600";

                return (
                  <div className="relative flex flex-col items-center text-center" key={step.label}>
                    <div className={`inline-flex h-16 w-16 items-center justify-center rounded-[22px] border border-white/80 shadow-[0_14px_34px_rgba(15,23,42,0.08)] sm:h-20 sm:w-20 ${toneClasses}`}>
                      <Icon className="h-7 w-7 sm:h-8 sm:w-8" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-[#0F172A] sm:text-lg">{step.label}</p>

                    {index < workflowSteps.length - 1 ? (
                      <>
                        <div className="absolute left-[calc(100%-0.25rem)] top-8 hidden h-px w-[calc(100%-1rem)] border-t border-dashed border-slate-300 sm:block" />
                        <span className="absolute left-[calc(100%-0.75rem)] top-[1.6rem] hidden h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow-[0_10px_24px_rgba(244,63,94,0.24)] sm:inline-flex">
                          <TriangleAlert className="h-3.5 w-3.5" />
                        </span>
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="mt-6 flex justify-center">
              <div className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-rose-100 bg-rose-50 px-5 py-3 text-sm font-medium text-rose-700 sm:text-base">
                Disparate records lead to errors, delays and lost money.
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {problemCards.map((problem) => {
            const Icon = problem.icon;

            return (
              <article
                className={`group relative flex min-h-[420px] flex-col rounded-[28px] border p-6 shadow-[0_16px_40px_rgba(15,23,42,0.06)] transition duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none hover:-translate-y-1 hover:shadow-[0_28px_56px_rgba(15,23,42,0.10)] focus-within:-translate-y-1 ${problem.cardClass}`}
                key={problem.title}
              >
                <div className={`pointer-events-none absolute inset-x-10 top-0 h-20 rounded-full blur-2xl opacity-0 transition duration-300 group-hover:opacity-100 group-focus-within:opacity-100 ${problem.glowClass}`} />
                <div className="relative z-10 flex h-full flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <span className={`inline-flex min-h-[44px] w-fit items-center rounded-2xl border px-4 text-xl font-semibold ${problem.badgeClass}`}>
                      {problem.id}
                    </span>
                    <div className={`inline-flex h-24 w-24 items-center justify-center rounded-[28px] border border-white/80 transition duration-300 group-hover:scale-105 group-focus-within:scale-105 motion-reduce:transform-none ${problem.iconWrapClass}`}>
                      <Icon className="h-11 w-11" />
                    </div>
                  </div>

                  <h3 className="mt-8 text-[2rem] font-semibold tracking-tight text-[#0F172A]">{problem.title}</h3>
                  <p className="mt-4 text-base leading-8 text-slate-600">{problem.description}</p>

                  <div className="mt-8 border-t border-dashed border-slate-200 pt-6 text-base leading-8 text-slate-600">
                    <span className={`font-semibold ${problem.linkClass}`}>Impact:</span> {problem.impact}
                  </div>

                  <Link
                    className={`mt-auto inline-flex min-h-[44px] w-fit items-center gap-3 pt-8 text-lg font-semibold transition duration-300 focus-visible:outline-none focus-visible:ring-4 motion-reduce:transform-none ${problem.linkClass}`}
                    href="#workflow"
                  >
                    <span>Learn more</span>
                    <ArrowRight className="h-5 w-5 transition duration-300 group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transform-none" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 overflow-hidden rounded-[30px] border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#fbfcff_100%)] p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)] sm:p-6 lg:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-2xl items-start gap-4">
              <div className="inline-flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-[#F97316] shadow-[0_12px_30px_rgba(249,115,22,0.14)]">
                <Layers3 className="h-8 w-8" />
              </div>
              <div>
                <h3 className="text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
                  BrickOps connects all these operations in one place.
                </h3>
                <p className="mt-3 text-base leading-8 text-slate-600 sm:text-lg">
                  From raw materials to payments — get complete clarity and control.
                </p>
              </div>
            </div>

            <Link
              className="inline-flex min-h-[56px] items-center justify-center gap-3 rounded-2xl bg-[#F97316] px-7 text-base font-semibold text-white shadow-[0_18px_40px_rgba(249,115,22,0.22)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 motion-reduce:transform-none"
              href="#workflow"
            >
              <span>See the Connected System</span>
              <ArrowRight className="h-5 w-5 transition duration-300 group-hover:translate-x-1 motion-reduce:transform-none" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function BeforeAfterSection() {
  return (
    <section className="border-y border-slate-200 bg-slate-100/80">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <SectionHeading
          eyebrow="Connected records"
          title="Replace Scattered Records with One Connected System"
          description="Move from disconnected updates to a workflow where operations, dues and reports stay linked."
        />
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <ComparisonCard items={marketingContent.beforeAfter.before} tone="muted" title="Before BrickOps" />
          <ComparisonCard items={marketingContent.beforeAfter.after} tone="accent" title="With BrickOps" />
        </div>
      </div>
    </section>
  );
}

function WorkflowSection() {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24" id="workflow">
      <SectionHeading
        eyebrow="Connected factory workflow"
        title="Manage the Complete Factory Workflow from One Platform"
        description="Each step remains connected so purchases, material balances, production, stock and payments can be reviewed in context."
      />
      <div className="mt-10">
        <WorkflowExplorer steps={marketingContent.workflow.steps} />
      </div>
    </section>
  );
}

function ProductTourSection() {
  return (
    <section className="border-y border-slate-200 bg-slate-100/70" id="product-tour">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <SectionHeading
          eyebrow="Product tour"
          title="See How BrickOps Works"
          description="Explore the main modules and how each one supports daily brick factory operations."
        />
        <div className="mt-10">
          <ProductTour tabs={marketingContent.productTour.tabs} />
        </div>
      </div>
    </section>
  );
}

function FeatureShowcase() {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <SectionHeading
        eyebrow="Core features"
        title="Everything You Need to Run Daily Brick Factory Operations"
        description="The homepage focuses on real factory workflows rather than generic ERP claims."
      />
      <div className="mt-10 space-y-8">
        {marketingContent.featureBlocks.map((feature, index) => (
          <article className="rounded-[32px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:p-8" id={feature.id} key={feature.id}>
            <div className={`grid gap-8 xl:grid-cols-2 ${index % 2 === 1 ? "xl:[&>*:first-child]:order-2" : ""}`}>
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#C2410C]">Core module</p>
                <h3 className="mt-3 text-3xl font-semibold tracking-tight text-[#0F172A]">{feature.title}</h3>
                <p className="mt-4 text-base leading-7 text-slate-600">{feature.description}</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {feature.features.map((item) => (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700" key={item}>
                      {item}
                    </div>
                  ))}
                </div>
              </div>
              <div className={`grid gap-4 ${feature.screenshots.length > 1 ? "lg:grid-cols-2" : ""}`}>
                {feature.screenshots.map((screenshot, screenshotIndex) => (
                  <MarketingImageFrame key={`${feature.id}-${screenshotIndex}`} screenshot={screenshot} />
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function RoleSection() {
  return (
    <section className="border-y border-slate-200 bg-slate-100/70" id="roles">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <SectionHeading
          eyebrow="Role-based benefits"
          title="The Right Information for Every Factory Role"
          description="Different teams see the workflows and summaries that match their day-to-day responsibilities."
        />
        <div className="mt-10">
          <RoleBenefits roles={marketingContent.roles} />
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24" id="how-it-works">
      <SectionHeading
        eyebrow="How it works"
        title="Start Using BrickOps in Three Simple Steps"
        description="The onboarding story stays focused on setup, daily use and review rather than custom implementation jargon."
      />
      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        {marketingContent.howItWorks.map((step) => (
          <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm" key={step.step}>
            <span className="inline-flex rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-sm font-semibold text-[#C2410C]">
              Step {step.step}
            </span>
            <h3 className="mt-5 text-2xl font-semibold text-[#0F172A]">{step.title}</h3>
            <p className="mt-3 text-base leading-7 text-slate-600">{step.description}</p>
          </article>
        ))}
      </div>
      <div className="mt-8">
        <Link className="onboard-btn-primary inline-flex items-center justify-center px-6" href={siteConfig.demoHref}>
          Book a Setup Walkthrough
        </Link>
      </div>
    </section>
  );
}

function MobileExperienceSection() {
  return (
    <section className="border-y border-slate-200 bg-slate-100/70">
      <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-24">
        <div>
          <SectionHeading
            eyebrow="Mobile experience"
            title="Manage Factory Operations from Your Phone"
            description={marketingContent.mobileExperience.description}
            compact
          />
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {marketingContent.mobileExperience.screens.map((screen) => (
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700" key={screen}>
                {screen}
              </div>
            ))}
          </div>
          <ul className="mt-6 space-y-3">
            {marketingContent.mobileExperience.benefits.map((benefit) => (
              <li className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm font-medium text-slate-700" key={benefit}>
                <Smartphone className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#C2410C]" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-center">
          <MarketingImageFrame screenshot={marketingContent.mobileExperience.screenshot} />
        </div>
      </div>
    </section>
  );
}

function ReliabilitySection() {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24" id="reliability">
      <SectionHeading
        eyebrow="Designed for real factory operations"
        title="Designed for Real Factory Operations"
        description="Reliability here means readable workflows, clear permission boundaries and better day-to-day confidence for plant teams."
      />
      <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {marketingContent.reliability.map((item, index) => {
          const Icon = reliabilityIcons[index];
          return (
            <article className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm" key={item.title}>
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#C2410C]">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-xl font-semibold text-[#0F172A]">{item.title}</h3>
              <p className="mt-3 text-base leading-7 text-slate-600">{item.description}</p>
            </article>
          );
        })}
      </div>

      {!marketingContent.testimonials.enabled ? (
        <div className="mt-8 rounded-[28px] border border-dashed border-slate-300 bg-slate-100 px-6 py-8 text-sm leading-7 text-slate-600">
          Customer proof is intentionally hidden until genuine testimonials, logos or case studies are available.
        </div>
      ) : null}
    </section>
  );
}

function PricingSection() {
  return (
    <section className="border-y border-slate-200 bg-slate-100/80" id="pricing">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <SectionHeading
          eyebrow="Pricing"
          title="Simple Plans for Brick Factories of Every Size"
          description="Pricing is presented as a scoped preview because plan details still depend on plant count, users and operational requirements."
        />
        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {marketingContent.pricing.plans.map((plan) => (
            <article
              className={`rounded-[28px] border p-6 shadow-sm ${
                plan.highlight ? "border-orange-200 bg-white ring-4 ring-orange-100" : "border-slate-200 bg-white"
              }`}
              key={plan.name}
            >
              <h3 className="text-2xl font-semibold text-[#0F172A]">{plan.name}</h3>
              <p className="mt-3 text-base leading-7 text-slate-600">{plan.description}</p>
              <ul className="mt-6 space-y-3">
                {plan.features.map((feature) => (
                  <li className="flex items-start gap-3 text-sm font-medium text-slate-700" key={feature}>
                    <BadgeCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#C2410C]" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="mt-6 rounded-[24px] border border-orange-200 bg-orange-50 px-5 py-4 text-sm font-medium text-orange-900">
          {marketingContent.pricing.note}
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row" id="book-demo">
          <Link className="onboard-btn-primary inline-flex items-center justify-center px-6" data-track="pricing-demo-click" href={siteConfig.demoHref}>
            Book a Demo
          </Link>
          <Link
            className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-slate-300 px-6 text-base font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
            data-track="pricing-discuss-click"
            href="#footer-contact"
          >
            Discuss Pricing
          </Link>
        </div>
      </div>
    </section>
  );
}

function FAQSection() {
  return (
    <section className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24" id="faq">
      <SectionHeading
        eyebrow="FAQs"
        title="Frequently Asked Questions"
        description="Answers stay aligned with the current product scope and avoid unsupported claims."
      />
      <div className="mt-10">
        <FAQAccordion items={marketingContent.faqs.items} />
      </div>
    </section>
  );
}

function FinalCTASection() {
  return (
    <section className="bg-[#0F172A]">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="relative overflow-hidden rounded-[36px] border border-white/10 bg-[linear-gradient(135deg,#0f172a_0%,#111827_55%,#1f2937_100%)] px-6 py-10 text-white sm:px-8 lg:px-12 lg:py-14">
          <div className="absolute -right-12 top-0 h-48 w-48 rounded-full bg-orange-500/20 blur-3xl" />
          <div className="absolute left-0 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-blue-500/15 blur-3xl" />
          <div className="relative z-10 max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-orange-300">Ready for a walkthrough</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">{marketingContent.finalCta.title}</h2>
            <p className="mt-5 text-lg leading-8 text-slate-300">{marketingContent.finalCta.description}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link className="onboard-btn-primary inline-flex items-center justify-center px-6" data-track="final-demo-click" href={siteConfig.demoHref}>
                Book a Free Demo
              </Link>
              <Link
                className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-white/20 px-6 text-base font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/20"
                data-track="final-whatsapp-click"
                href={siteConfig.whatsappHref}
              >
                Chat on WhatsApp
              </Link>
            </div>
            <div className="mt-6 flex flex-col gap-3 text-sm text-slate-300 sm:flex-row sm:gap-6">
              {marketingContent.finalCta.assurance.map((item) => (
                <span className="flex items-center gap-2" key={item}>
                  <BadgeCheck className="h-4 w-4 text-orange-300" />
                  {item}
                </span>
              ))}
            </div>
            {!siteConfig.isWhatsappConfigured ? (
              <p className="mt-4 text-sm text-slate-400">
                WhatsApp contact link is not configured yet. Replace the placeholder link with the live business WhatsApp URL.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function MarketingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white" id="footer">
      <div className="mx-auto w-full max-w-[1240px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_0.9fr_0.9fr_0.9fr_1fr_1.1fr]">
          <div>
            <p className="text-3xl font-semibold tracking-tight text-[#0F172A]">
              Brick<span className="text-[#C2410C]">Ops</span>
            </p>
            <p className="mt-4 max-w-sm text-base leading-7 text-slate-600">{marketingContent.footer.description}</p>
          </div>
          <FooterColumn icon={Layers3} items={marketingContent.footer.product} title="Product" />
          <FooterColumn icon={Users} items={marketingContent.footer.solutions} title="Solutions" />
          <FooterColumn icon={BriefcaseBusiness} items={marketingContent.footer.company} title="Company" />
          <FooterColumn icon={BookOpenText} items={marketingContent.footer.resources} title="Resources" />
          <div id="footer-contact">
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
              <Factory className="h-4 w-4 text-[#C2410C]" />
              <span>Contact</span>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-7 text-slate-600">
              <p>Phone: To be configured</p>
              <p>WhatsApp: To be configured</p>
              <p>Sales email: To be configured</p>
              <p>Support email: To be configured</p>
              <p>Business location: To be configured</p>
            </div>
          </div>
        </div>
        <div className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-500">
          <p>&copy; 2026 JASIQ Labs Private Limited. All rights reserved.</p>
          <p className="mt-2">BrickOps is a product of JASIQ Labs Private Limited.</p>
        </div>
      </div>
    </footer>
  );
}

function StickyMobileCta() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-10px_30px_rgba(15,23,42,0.12)] backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3">
        <Link className="onboard-btn-primary inline-flex flex-1 items-center justify-center px-4 text-sm" href={siteConfig.demoHref}>
          Book Demo
        </Link>
        <Link
          className="inline-flex min-h-[52px] flex-1 items-center justify-center rounded-2xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
          href={siteConfig.whatsappHref}
        >
          WhatsApp
        </Link>
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  description,
  eyebrow,
  compact = false
}: {
  title: string;
  description: string;
  eyebrow: string;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "max-w-2xl" : "max-w-3xl"}>
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#C2410C]">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl lg:text-5xl">{title}</h2>
      <p className="mt-4 text-base leading-8 text-slate-600 sm:text-lg">{description}</p>
    </div>
  );
}

function ComparisonCard({
  title,
  items,
  tone
}: {
  title: string;
  items: string[];
  tone: "muted" | "accent";
}) {
  const isAccent = tone === "accent";
  return (
    <article className={`rounded-[28px] border p-6 shadow-sm sm:p-8 ${isAccent ? "border-orange-200 bg-white" : "border-slate-200 bg-white"}`}>
      <div className="flex items-center gap-3">
        <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${isAccent ? "bg-orange-50 text-[#C2410C]" : "bg-slate-100 text-slate-600"}`}>
          {isAccent ? <PackageCheck className="h-6 w-6" /> : <TriangleAlert className="h-6 w-6" />}
        </div>
        <h3 className="text-2xl font-semibold text-[#0F172A]">{title}</h3>
      </div>
      <ul className="mt-6 space-y-3">
        {items.map((item) => (
          <li className="flex items-start gap-3 text-base leading-7 text-slate-600" key={item}>
            <span className={`mt-2 h-2.5 w-2.5 rounded-full ${isAccent ? "bg-[#C2410C]" : "bg-slate-300"}`} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function FooterColumn({
  title,
  items,
  icon: Icon
}: {
  title: string;
  items: string[];
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
        <Icon className="h-4 w-4 text-[#C2410C]" />
        <span>{title}</span>
      </div>
      <ul className="mt-4 space-y-3 text-sm leading-7 text-slate-600">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
