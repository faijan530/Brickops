"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ProductTab } from "@/modules/marketing/types";
import { MarketingImageFrame } from "./MarketingImageFrame";

export function ProductTour({ tabs }: { tabs: ProductTab[] }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id);
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  return (
    <div className="rounded-[32px] border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
      <div className="overflow-x-auto pb-2" role="tablist" aria-label="BrickOps product tour tabs">
        <div className="flex min-w-max gap-2">
          {tabs.map((tab) => {
            const active = tab.id === activeTab.id;
            return (
              <button
                aria-controls={`product-tour-panel-${tab.id}`}
                aria-selected={active}
                className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 ${
                  active ? "border-[#C2410C] bg-[#C2410C] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                }`}
                data-track={`product-tab-${tab.id}`}
                key={tab.id}
                onClick={() => setActiveId(tab.id)}
                role="tab"
                type="button"
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[0.85fr_1.15fr]" id={`product-tour-panel-${activeTab.id}`} role="tabpanel">
        <div className="flex flex-col">
          <h3 className="text-3xl font-semibold tracking-tight text-[#0F172A]">{activeTab.title}</h3>
          <p className="mt-4 text-base leading-7 text-slate-600">{activeTab.description}</p>
          <ul className="mt-6 space-y-3">
            {activeTab.benefits.map((benefit) => (
              <li className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700" key={benefit}>
                {benefit}
              </li>
            ))}
          </ul>
          <Link
            className="mt-6 inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-[#C2410C] transition hover:text-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
            href={activeTab.ctaHref}
          >
            <span>{activeTab.ctaLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <MarketingImageFrame screenshot={activeTab.screenshot} />
      </div>
    </div>
  );
}
