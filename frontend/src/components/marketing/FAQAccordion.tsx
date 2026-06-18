"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/modules/marketing/types";

export function FAQAccordion({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const open = openIndex === index;
        return (
          <div className="rounded-[24px] border border-slate-200 bg-white px-5 py-2 shadow-sm" key={item.question}>
            <button
              aria-controls={`faq-panel-${index}`}
              aria-expanded={open}
              className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
              data-track={`faq-${index + 1}`}
              onClick={() => setOpenIndex((current) => (current === index ? null : index))}
              type="button"
            >
              <span className="text-base font-semibold text-[#0F172A]">{item.question}</span>
              <ChevronDown className={`h-5 w-5 flex-shrink-0 text-slate-500 transition ${open ? "rotate-180" : ""}`} />
            </button>
            {open ? <p className="pb-5 text-sm leading-7 text-slate-600" id={`faq-panel-${index}`}>{item.answer}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
