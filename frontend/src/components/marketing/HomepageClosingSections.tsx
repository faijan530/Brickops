"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Headphones,
  HelpCircle,
  MessageCircleQuestion,
  Minus,
  Plus,
  ShieldCheck,
  Users,
  Zap
} from "lucide-react";
import { DeferredPublicPricing } from "./DeferredMarketingWidgets";
import { marketingFaqs } from "@/modules/marketing/public-content";
import { siteConfig } from "@/lib/seo/site";

const faqCategories = [
  {
    id: "product",
    label: "PRODUCT",
    description: "Everything about BrickOps product",
    icon: Box
  },
  {
    id: "operations",
    label: "OPERATIONS",
    description: "Manage teams, plants and day-to-day work",
    icon: Users
  },
  {
    id: "getting-started",
    label: "GETTING STARTED",
    description: "Setup, onboarding and support",
    icon: Headphones
  }
] as const;

const trustPoints = [
  {
    title: "Secure by design",
    description: "Your data is always protected",
    icon: ShieldCheck,
    color: "text-emerald-600",
    bg: "bg-emerald-50 border-emerald-100"
  },
  {
    title: "Built for factory scale",
    description: "Works for single or multi-plant operations",
    icon: Zap,
    color: "text-orange-600",
    bg: "bg-orange-50 border-orange-100"
  },
  {
    title: "Human support",
    description: "We help you succeed, every step",
    icon: Headphones,
    color: "text-blue-600",
    bg: "bg-blue-50 border-blue-100"
  }
] as const;

export function HomepageClosingSections() {
  const [activeCategory, setActiveCategory] = useState<string>("product");
  const [openQuestion, setOpenQuestion] = useState<string | null>(marketingFaqs[0].question);

  const filteredFaqs = useMemo(() => {
    return marketingFaqs.filter((item) => !item.category || item.category === activeCategory);
  }, [activeCategory]);

  const handleCategoryChange = (catId: string) => {
    setActiveCategory(catId);
    const categoryItems = marketingFaqs.filter((item) => !item.category || item.category === catId);
    if (categoryItems.length > 0) {
      setOpenQuestion(categoryItems[0].question);
    } else {
      setOpenQuestion(null);
    }
  };

  const toggleAccordion = (question: string) => {
    setOpenQuestion((prev) => (prev === question ? null : question));
  };

  return (
    <>
      {/* 1. Pricing Preview Section */}
      <section id="pricing-preview" className="relative overflow-hidden border-y border-slate-200 bg-[#F6F7F4] py-10 sm:py-12 lg:py-14">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_84%_12%,rgba(5,150,105,0.08),transparent_28%),radial-gradient(circle_at_12%_80%,rgba(233,80,14,0.08),transparent_26%)]" />
        <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:gap-5 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] sm:tracking-[0.20em] text-[#D9470A] sm:text-sm">Simple, transparent plans</p>
              <h2 className="mt-3 text-[24px] xs:text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[48px] lg:leading-[1.08]">
                Choose your paid plan. <span className="text-[#E9500E]">Start its configured trial when available.</span>
              </h2>
              <p className="mt-3.5 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">Trial duration and pricing are shown from BrickOps&apos; current billing configuration. If a plan has no trial, payment is required before operational access.</p>
            </div>
            <Link href="/pricing" className="group inline-flex min-h-11 w-full sm:w-auto items-center justify-center self-start rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0F1B33] shadow-xs transition-all hover:border-orange-200 hover:text-[#D9470A] hover:shadow-sm lg:self-auto">
              Compare all plans <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
          <DeferredPublicPricing preview />
          <div className="mt-6 grid gap-2.5 sm:gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 text-xs sm:text-sm font-medium text-slate-600 shadow-xs backdrop-blur sm:grid-cols-3 sm:p-5">
            {["Trial duration is configured per paid plan", "Published pricing is server-confirmed", "No permanent FREE fallback after trial or cancellation"].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 flex-none text-emerald-600" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Redesigned FAQ Section */}
      <section id="faq-section" className="relative overflow-hidden bg-slate-50/40 py-10 sm:py-16 lg:py-20">
        <div aria-hidden className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle,rgba(15,27,51,0.04)_1px,transparent_1px)] [background-size:24px_24px]" />
        
        <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          {/* Header Area */}
          <header className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-orange-200/80 bg-orange-50 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#D9470A]">
              <HelpCircle className="h-3.5 w-3.5 text-[#E9500E]" />
              Questions before you start
            </div>
            <h2 className="mt-3.5 text-[24px] xs:text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[46px] lg:leading-[1.12]">
              The practical things factory teams usually <span className="text-[#E9500E]">want to confirm.</span>
            </h2>
            <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base sm:leading-7 lg:text-lg">
              Clear answers about mobile use, staff accounts, plants, dues and setup before you create a workspace.
            </p>
          </header>

          {/* Main FAQ Container Surface */}
          <div className="mt-8 sm:mt-9 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_12px_40px_rgba(15,27,51,0.04)] sm:p-6 lg:p-7 sm:rounded-3xl">
            
            {/* Responsive Categories Bar for Mobile / Tablet (< 1024px) */}
            <div className="mb-5 flex overflow-x-auto gap-2 pb-2 scrollbar-none border-b border-slate-100 lg:hidden">
              {faqCategories.map((cat) => {
                const isActive = activeCategory === cat.id;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold transition-all min-h-[44px] ${
                      isActive
                        ? "bg-orange-50 border border-orange-200 text-[#D9470A] shadow-xs"
                        : "bg-slate-50 border border-slate-200/70 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${isActive ? "text-[#E9500E]" : "text-slate-500"}`} />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Desktop Layout Grid (32% Sidebar / 68% FAQ Content) */}
            <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-8 lg:divide-x lg:divide-slate-100">
              
              {/* Category Sidebar (Desktop) */}
              <div className="hidden flex-col justify-between lg:flex lg:pr-6">
                <div className="space-y-2">
                  <p className="px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Categories
                  </p>
                  {faqCategories.map((cat) => {
                    const isActive = activeCategory === cat.id;
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryChange(cat.id)}
                        className={`group flex w-full items-start gap-3.5 rounded-xl p-3.5 text-left transition-all ${
                          isActive
                            ? "border-l-4 border-[#E9500E] bg-orange-50/70 pl-3 pr-3.5 shadow-xs"
                            : "hover:bg-slate-50/80 border-l-4 border-transparent"
                        }`}
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                            isActive
                              ? "bg-orange-100/90 text-[#E9500E]"
                              : "bg-slate-100 text-slate-500 group-hover:bg-slate-200/70 group-hover:text-slate-700"
                          }`}
                        >
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0">
                          <span
                            className={`block text-xs font-bold uppercase tracking-wider ${
                              isActive ? "text-[#0F1B33]" : "text-slate-700 group-hover:text-[#0F1B33]"
                            }`}
                          >
                            {cat.label}
                          </span>
                          <span
                            className={`mt-0.5 block text-xs ${
                              isActive ? "text-slate-600 font-medium" : "text-slate-500"
                            }`}
                          >
                            {cat.description}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Sidebar Footer CTA */}
                <div className="mt-8 rounded-2xl border border-orange-200/70 bg-gradient-to-br from-orange-50/60 via-orange-50/30 to-amber-50/20 p-4 transition-all hover:border-orange-300">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100/80 text-[#E9500E]">
                      <MessageCircleQuestion className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-600">Still have a question?</p>
                      <Link
                        href="/contact"
                        className="mt-0.5 inline-flex items-center text-xs font-bold text-[#D9470A] transition-colors hover:text-[#E9500E]"
                      >
                        Talk to our team <ArrowRight className="ml-1 h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>

              {/* FAQ Accordion Section (Desktop Right Column & Mobile Main) */}
              <div className="lg:pl-6">
                <div className="divide-y divide-slate-100">
                  {filteredFaqs.map((item) => {
                    const isOpen = openQuestion === item.question;
                    return (
                      <div
                        key={item.question}
                        className={`transition-colors duration-200 rounded-xl ${
                          isOpen ? "bg-orange-50/30 px-2 sm:px-3" : "hover:bg-slate-50/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleAccordion(item.question)}
                          aria-expanded={isOpen}
                          className="flex min-h-[52px] sm:min-h-[58px] w-full items-center justify-between gap-3 sm:gap-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-200 rounded-lg"
                        >
                          <span className="text-sm sm:text-base font-semibold text-[#0F1B33] sm:text-[17px] leading-snug">
                            {item.question}
                          </span>
                          <span
                            aria-hidden
                            className={`flex h-6.5 w-6.5 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full border transition-all ${
                              isOpen
                                ? "border-orange-200 bg-orange-50 text-[#E9500E]"
                                : "border-slate-200 bg-slate-50 text-slate-500 group-hover:border-slate-300"
                            }`}
                          >
                            {isOpen ? (
                              <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                            ) : (
                              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                            )}
                          </span>
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: "easeInOut" }}
                              className="overflow-hidden"
                            >
                              <p className="pb-4 pr-4 sm:pr-8 text-xs sm:text-[15px] leading-relaxed text-slate-600">
                                {item.answer}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>

                {/* Mobile / Tablet Footer CTA (< 1024px) */}
                <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-orange-200/70 bg-orange-50/50 p-3.5 lg:hidden">
                  <div className="flex items-center gap-2.5">
                    <MessageCircleQuestion className="h-4.5 w-4.5 text-[#E9500E] shrink-0" />
                    <span className="text-xs font-semibold text-slate-700">Still have a question?</span>
                  </div>
                  <Link
                    href="/contact"
                    className="inline-flex items-center text-xs font-bold text-[#D9470A] hover:text-[#E9500E]"
                  >
                    Talk to our team <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

            </div>

          </div>

          {/* Bottom Trust Points Strip */}
          <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-4 text-xs font-medium text-slate-600 shadow-xs sm:grid-cols-3 sm:p-4.5">
            {trustPoints.map((point) => {
              const Icon = point.icon;
              return (
                <div key={point.title} className="flex items-center gap-3">
                  <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${point.bg} ${point.color}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="block font-bold text-[#0F1B33]">{point.title}</span>
                    <span className="block text-[11px] text-slate-500">{point.description}</span>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* 3. Final Call to Action Section */}
      <section className="relative overflow-hidden bg-[#0B1830] py-10 sm:py-14 lg:py-16 text-white">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-20%,rgba(233,80,14,0.34),transparent_42%),linear-gradient(90deg,rgba(255,255,255,0.018)_1px,transparent_1px),linear-gradient(rgba(255,255,255,0.018)_1px,transparent_1px)] [background-size:auto,42px_42px,42px_42px]" />
        <div className="relative mx-auto w-full max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-7 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[0.08] px-3 py-1.5 text-[11px] xs:text-xs font-bold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5 xs:h-4 xs:w-4" /> Paid plans · configurable trials
              </div>
              <p className="mt-4 sm:mt-5 text-xs font-bold uppercase tracking-[0.16em] sm:tracking-[0.20em] text-orange-300 sm:text-sm">Start your factory workspace</p>
              <h2 className="mt-3 max-w-4xl text-[22px] xs:text-28px font-bold tracking-[-0.04em] sm:text-4xl lg:text-[48px] lg:leading-[1.08]">Start with your real factory records. Build the operating picture from there.</h2>
              <p className="mt-4 max-w-2xl text-xs xs:text-sm leading-relaxed sm:text-base sm:leading-7 text-slate-300">Choose a paid plan and start its configured trial when available. If you prefer a walkthrough first, book a free demo focused on the workflows your plant actually uses.</p>
            </div>
            <div className="grid w-full min-w-0 sm:min-w-[240px] gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <Link href="/pricing" className="inline-flex min-h-[50px] sm:min-h-[52px] items-center justify-center rounded-2xl bg-[#E9500E] px-5 sm:px-6 text-sm font-bold text-white shadow-[0_16px_38px_rgba(233,80,14,0.25)] transition hover:bg-orange-700">View Plans &amp; Trials <ArrowRight className="ml-2 h-4 w-4" /></Link>
              <Link href="/book-demo" className="inline-flex min-h-[50px] sm:min-h-[52px] items-center justify-center rounded-2xl border border-white/15 bg-white/[0.05] px-5 sm:px-6 text-sm font-bold text-white transition hover:bg-white/[0.09]">Book Free Demo</Link>
            </div>
          </div>

          {/* Bottom Strip with Features on Left & WhatsApp Link on Right */}
          <div className="mt-8 flex flex-col gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between text-xs sm:text-sm">
            <div className="flex flex-wrap gap-x-4 sm:gap-x-6 gap-y-2 text-slate-400 font-medium">
              <span>Production &amp; stock</span>
              <span>Sales &amp; dues</span>
              <span>Labour &amp; expenses</span>
              <span>Plant-level reports</span>
            </div>

            {siteConfig.isWhatsappConfigured ? (
              <a
                href={siteConfig.whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center text-xs sm:text-sm font-bold text-emerald-300 hover:text-emerald-200 transition-colors self-start sm:self-auto sm:ml-auto"
              >
                Prefer WhatsApp? Chat with BrickOps <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}
