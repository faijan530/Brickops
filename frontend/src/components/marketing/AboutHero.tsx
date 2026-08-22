import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";

export function AboutHero() {
  return (
    <section className="relative w-full overflow-hidden bg-[#FAF9F7] pt-0 pb-4 sm:pb-5 lg:pb-6 text-[#0F172A]">
      {/* Background Factory Image Container for Mobile & Desktop */}
      <div className="absolute inset-0 w-full h-full overflow-hidden">
        {/* On Mobile/Tablet: Image fills entire background */}
        {/* On Desktop (lg): Image is anchored to the right 52% of hero */}
        <div className="absolute inset-0 lg:left-auto lg:right-0 lg:w-[52%] xl:w-[54%] h-full w-full">
          <img
            src="/marketing/about-factory-hero.webp"
            alt="BrickOps brick manufacturing factory plant"
            className="h-full w-full object-cover object-[75%_center] xl:object-right-center opacity-25 lg:opacity-100"
          />
          {/* Mobile Overlay: Soft warm gradient tint guaranteeing 100% text contrast & visibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAF9F7]/95 via-[#FAF9F7]/92 to-[#FAF9F7]/96 lg:hidden"
          />
          {/* Desktop Overlay: Left-to-right fade gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden lg:block w-36 xl:w-48 bg-gradient-to-r from-[#FAF9F7] via-[#FAF9F7]/70 to-transparent"
          />
        </div>
      </div>

      {/* Subtle industrial grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.03)_1px,transparent_1px)] bg-[size:32px_32px] sm:bg-[size:36px_36px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]"
      />

      <div className="relative mx-auto w-full max-w-[1240px] px-3.5 sm:px-6 lg:px-8 z-10">
        {/* Main 2-column hero composition */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 sm:gap-8 lg:gap-10 pt-3.5 sm:pt-5 lg:pt-6">
          {/* Left Content Area (~46% desktop width) */}
          <div className="w-full lg:w-[46%] lg:flex-none lg:py-2">
            {/* Eyebrow Badge */}
            <div className="inline-flex flex-col items-start">
              <span className="text-[12px] sm:text-[13px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.20em] text-[#E9500E]">
                ABOUT BRICKOPS
              </span>
              <div className="mt-1 sm:mt-1.5 h-[2.5px] w-6 sm:w-7 rounded-full bg-[#E9500E]" />
            </div>

            {/* Headline */}
            <h1 className="mt-2.5 sm:mt-3 text-[26px] xs:text-3xl sm:text-4xl lg:text-[46px] xl:text-[50px] leading-[1.14] sm:leading-[1.12] lg:leading-[1.10] tracking-[-0.03em] font-extrabold text-[#0F172A] break-words">
              Built around the{" "}
              <br className="hidden sm:inline" />
              operating reality{" "}
              <br className="hidden sm:inline" />
              of <span className="text-[#E9500E]">Bricks</span> plants.
            </h1>

            {/* Supporting Copy */}
            <p className="mt-3 sm:mt-3.5 max-w-[520px] text-sm sm:text-base lg:text-[17px] leading-[1.55] sm:leading-[1.6] text-slate-700 sm:text-slate-600 font-medium sm:font-normal">
              BrickOps by JASIQ Labs brings production, materials, finished stock, sales, customer/vendor accounts, labour, expenses and reporting into connected factory workflows.
            </p>

            {/* CTA Area */}
            <div className="mt-4 sm:mt-5 flex flex-col gap-2.5 sm:gap-3.5 sm:flex-row sm:items-center w-full">
              <Link
                href="/features"
                className="inline-flex min-h-[48px] sm:min-h-[52px] h-[48px] sm:h-[52px] w-full sm:w-auto items-center justify-center rounded-xl bg-[#E9500E] px-5 sm:px-6 text-sm sm:text-base font-bold text-white transition-all hover:bg-[#D9470A] shadow-xs active:translate-y-[0.5px]"
              >
                Explore Features <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
              <Link
                href="/book-demo"
                className="inline-flex min-h-[48px] sm:min-h-[52px] h-[48px] sm:h-[52px] w-full sm:w-auto items-center justify-center rounded-xl border border-slate-300/90 bg-white/95 px-5 sm:px-6 text-sm sm:text-base font-bold text-[#0F172A] transition-all hover:bg-slate-50 hover:border-slate-400 active:translate-y-[0.5px]"
              >
                Book a Free Demo <ArrowRight className="ml-2 h-4 w-4 text-[#0F172A]" />
              </Link>
            </div>

            {/* Trust Sentence */}
            <div className="mt-3 sm:mt-4 flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-slate-600">
              <ShieldCheck className="h-4 w-4 flex-none text-[#E9500E]" />
              <span>Trusted by brick manufacturers across India</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
