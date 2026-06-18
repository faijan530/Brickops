"use client";

import { useState } from "react";
import type { MarketingScreenshot, MarketingStat } from "@/modules/marketing/types";
import { MarketingImageFrame } from "./MarketingImageFrame";

const ringClasses: Record<MarketingStat["tone"], string> = {
  orange: "border-orange-200 bg-orange-50 text-orange-900",
  blue: "border-blue-200 bg-blue-50 text-blue-900",
  green: "border-emerald-200 bg-emerald-50 text-emerald-900",
  slate: "border-slate-200 bg-slate-100 text-slate-900"
};

export function HeroVisual({
  screenshot,
  mobileScreenshot,
  labels,
  stats
}: {
  screenshot: MarketingScreenshot;
  mobileScreenshot: MarketingScreenshot;
  labels: string[];
  stats: MarketingStat[];
}) {
  const [activeLabel, setActiveLabel] = useState(labels[0]);

  return (
    <div className="relative mx-auto w-full max-w-[680px]">
      <div className="mb-4 flex flex-wrap gap-2">
        {labels.map((label) => {
          const active = activeLabel === label;
          return (
            <button
              aria-pressed={active}
              className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 ${
                active ? "border-[#C2410C] bg-[#C2410C] text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
              }`}
              data-track={`hero-label-${label.toLowerCase()}`}
              key={label}
              onClick={() => setActiveLabel(label)}
              type="button"
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="relative rounded-[30px] border border-slate-200 bg-white p-3 shadow-[0_40px_100px_rgba(15,23,42,0.12)]">
        <div className="absolute inset-x-8 top-8 z-10 rounded-2xl border border-orange-200 bg-orange-50/80 px-4 py-3 text-sm font-medium text-orange-900 backdrop-blur">
          {activeLabel} view highlighted. Replace this placeholder with a real BrickOps screen crop for the selected module.
        </div>

        <MarketingImageFrame priority screenshot={screenshot} />

        <div className="absolute -bottom-10 left-4 z-20 w-[40%] min-w-[180px] sm:left-8 sm:w-[32%]">
          <MarketingImageFrame mobile screenshot={mobileScreenshot} />
        </div>
      </div>

      <div className="mt-16 grid gap-3 sm:grid-cols-2">
        {stats.map((stat) => {
          const active = activeLabel.toLowerCase().includes(stat.label.split(" ")[0].toLowerCase()) || activeLabel === "Payments" && stat.label.includes("Due");
          return (
            <div
              className={`rounded-2xl border px-4 py-4 transition ${
                active ? `${ringClasses[stat.tone]} ring-4 ring-orange-100` : "border-slate-200 bg-white text-slate-800"
              }`}
              key={stat.label}
            >
              <p className="text-sm font-medium">{stat.label}</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight">{stat.value}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
