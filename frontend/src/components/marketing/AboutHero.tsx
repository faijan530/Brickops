import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Play,
  RefreshCw,
  ShieldCheck
} from "lucide-react";

const TRUST_POINTS = [
  {
    title: "Your plant data is safe and private",
    icon: ShieldCheck,
  },
  {
    title: "No card needed to get started",
    icon: CheckCircle2,
  },
  {
    title: "Upgrade or cancel anytime",
    icon: RefreshCw,
  },
] as const;

export function AboutHero() {
  return (
    <section className="relative w-full overflow-hidden bg-[#FAF9F7] pt-0 pb-6 sm:pb-8 lg:pb-10 text-[#0F172A]">
      {/* Background Factory Image Container for Mobile & Desktop */}
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none">
        {/* On Mobile/Tablet: Image fills entire background with soft fade */}
        {/* On Desktop (lg): Image is anchored to the right 55% of hero */}
        <div className="absolute inset-0 lg:left-auto lg:right-0 lg:w-[55%] xl:w-[58%] h-full w-full">
          <img
            src="/marketing/about-factory-hero.webp"
            alt="BrickOps brick manufacturing factory plant and curing yard"
            className="h-full w-full object-cover object-[70%_center] xl:object-right-center opacity-30 lg:opacity-95 xl:opacity-100 transition-opacity duration-300"
          />
          {/* Mobile Overlay: Soft warm gradient tint guaranteeing 100% text contrast & visibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAF9F7]/95 via-[#FAF9F7]/90 to-[#FAF9F7]/95 lg:hidden"
          />
          {/* Desktop Overlay: Left-to-right fade gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden lg:block w-48 xl:w-64 bg-gradient-to-r from-[#FAF9F7] via-[#FAF9F7]/85 to-transparent"
          />
        </div>
      </div>

      {/* Subtle industrial grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.03)_1px,transparent_1px)] bg-[size:32px_32px] sm:bg-[size:36px_36px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]"
      />

      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8 z-10">
        {/* Main 2-column hero composition */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 sm:gap-8 lg:gap-10 pt-4 sm:pt-6 lg:pt-8">
          {/* Left Content Area (~48% desktop width) */}
          <div className="w-full lg:w-[48%] xl:w-[50%] lg:flex-none lg:py-2">
            {/* Eyebrow Badge */}
            <div className="inline-flex flex-col items-start">
              <span className="text-[12px] sm:text-[13px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.20em] text-[#E9500E]">
                ABOUT BRICKOPS
              </span>
              <div className="mt-1 sm:mt-1.5 h-1 w-10 sm:w-12 rounded-full bg-[#E9500E]" />
            </div>

            {/* Headline */}
            <h1 className="mt-3.5 sm:mt-4 text-[32px] xs:text-[36px] sm:text-[42px] lg:text-[46px] xl:text-[52px] leading-[1.12] sm:leading-[1.12] tracking-[-0.035em] font-extrabold text-[#0F172A] break-words">
              Built for <br className="hidden sm:inline" />
              <span className="text-[#E9500E]">brick manufacturing.</span> <br className="hidden sm:inline" />
              Simplify every step.
            </h1>

            {/* Supporting Copy */}
            <p className="mt-3.5 sm:mt-4 max-w-[540px] text-[14.5px] sm:text-[16px] lg:text-[16.5px] leading-[1.6] text-slate-600 font-normal">
              BrickOps helps you manage production, materials, brick stock, sales, payments, labour and expenses — so your plant runs smoothly every day.
            </p>

            {/* Action Buttons (3-Tier CTA) */}
            <div className="mt-5 sm:mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              {/* Primary CTA: Explore Features */}
              <Link
                href="/features"
                className="group flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center rounded-xl bg-[#E9500E] hover:bg-[#D9470A] px-5 sm:px-6 text-[13.5px] sm:text-[14px] font-bold text-white shadow-[0_6px_20px_rgba(233,80,14,0.28)] transition-all duration-200 hover:shadow-[0_8px_24px_rgba(233,80,14,0.36)] whitespace-nowrap"
              >
                <span>Explore Features</span>
                <ArrowRight className="ml-2 h-4 w-4 flex-none transition-transform group-hover:translate-x-1" />
              </Link>

              {/* Secondary CTA: Watch Demo */}
              <a
                href="https://youtu.be/bc1BbvlWmNY"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4.5 sm:px-5.5 text-[13.5px] sm:text-[14px] font-bold text-[#0F172A] shadow-2xs transition-all duration-200 hover:border-slate-400 whitespace-nowrap"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0F172A] text-white shadow-xs transition-transform group-hover:scale-105 flex-none">
                  <Play className="h-2.5 w-2.5 fill-current text-white translate-x-[0.5px]" />
                </span>
                <span>Watch Demo</span>
              </a>

              {/* Tertiary CTA: Book Free Demo */}
              <Link
                href="/book-demo"
                className="flex h-[48px] sm:h-[50px] xl:h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4.5 sm:px-5.5 text-[13.5px] sm:text-[14px] font-bold text-[#0F172A] shadow-2xs transition-all duration-200 hover:border-slate-400 whitespace-nowrap"
              >
                <Calendar className="h-4 w-4 text-slate-700 flex-none" />
                <span>Book Free Demo</span>
              </Link>
            </div>

            {/* Bottom Trust Points Row */}
            <div className="mt-6 sm:mt-7 pt-4 border-t border-slate-200/80">
              <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 lg:gap-x-4 xl:gap-x-5 gap-y-2.5">
                {TRUST_POINTS.map((item, idx) => (
                  <div key={item.title} className="flex items-center gap-1.5 sm:gap-2">
                    <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full border border-orange-300/80 bg-orange-50/70 text-[#E9500E]">
                      <item.icon className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                    </span>
                    <span className="text-[11.5px] sm:text-[12.5px] font-medium text-slate-700 whitespace-nowrap">
                      {item.title}
                    </span>
                    {idx < TRUST_POINTS.length - 1 && (
                      <span className="hidden lg:inline-block h-3 w-[1px] bg-slate-300/80 ml-1.5" aria-hidden="true" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
