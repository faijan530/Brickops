"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { WorkflowStep } from "@/modules/marketing/types";
import { MarketingImageFrame } from "./MarketingImageFrame";

export function WorkflowExplorer({ steps }: { steps: WorkflowStep[] }) {
  const [activeId, setActiveId] = useState(steps[0]?.id);
  const activeStep = steps.find((step) => step.id === activeId) ?? steps[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[0.92fr_1.08fr]">
      <div className="rounded-[28px] border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-3">
          {steps.map((step, index) => {
            const active = step.id === activeStep.id;
            return (
              <div className="flex items-start gap-3" key={step.id}>
                <button
                  aria-pressed={active}
                  className={`flex min-h-14 flex-1 items-center justify-between rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 ${
                    active ? "border-[#C2410C] bg-orange-50 text-[#0F172A]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                  data-track={`workflow-${step.id}`}
                  onClick={() => setActiveId(step.id)}
                  type="button"
                >
                  <span className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">
                      {index + 1}
                    </span>
                    <span className="text-sm font-semibold sm:text-base">{step.label}</span>
                  </span>
                  <ArrowRight className={`h-4 w-4 transition ${active ? "text-[#C2410C]" : "text-slate-400"}`} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-white p-5 sm:p-7">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#C2410C]">Selected workflow module</p>
        <h3 className="mt-3 text-3xl font-semibold tracking-tight text-[#0F172A]">{activeStep.title}</h3>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">{activeStep.description}</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          {activeStep.benefits.map((benefit) => (
            <li className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm font-medium text-slate-700" key={benefit}>
              {benefit}
            </li>
          ))}
        </ul>
        <div className="mt-8">
          <MarketingImageFrame screenshot={activeStep.screenshot} />
        </div>
      </div>
    </div>
  );
}
