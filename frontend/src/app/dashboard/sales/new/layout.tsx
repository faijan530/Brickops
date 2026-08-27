"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Boxes, Truck, CheckCircle2, Circle, Settings2, Sparkles } from "lucide-react";

export default function NewSaleLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isMaterialSale = pathname.startsWith("/dashboard/sales/new/material");
  const isFinishedBrick = !isMaterialSale;

  return (
    <div className="space-y-5">
      {/* Category Selection Section */}
      <section
        aria-label="Sale Type Selection"
        className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm sm:p-5"
      >
        <div className="flex flex-col gap-1 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Select Sale Category</span>
            </div>
            <p className="text-xs text-slate-500 sm:text-sm">
              Choose one category below to load the appropriate billing form and inventory checks.
            </p>
          </div>

          {/* Quick Settings Shortcut for Material Sales */}
          <Link
            href="/dashboard/sales/new/material/settings"
            className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <Settings2 className="h-3.5 w-3.5 text-slate-400" />
            <span>Material Pricing & Visibility</span>
          </Link>
        </div>

        {/* 2-Option Card Grid */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4" role="radiogroup" aria-label="Select what you are selling">
          {/* Option 1: Finished Brick */}
          <Link
            href="/dashboard/sales/new"
            role="radio"
            aria-checked={isFinishedBrick}
            className={`group relative flex items-start gap-3.5 rounded-xl border p-3.5 transition-all duration-200 sm:p-4 ${
              isFinishedBrick
                ? "border-amber-500/80 bg-gradient-to-br from-amber-50/70 via-orange-50/30 to-white shadow-sm ring-2 ring-amber-500/20"
                : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/70 hover:shadow-xs"
            }`}
          >
            {/* Icon Badge */}
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-11 sm:w-11 ${
                isFinishedBrick
                  ? "bg-amber-500 text-white shadow-sm shadow-amber-500/30"
                  : "bg-slate-100 text-slate-600 group-hover:bg-slate-200/80 group-hover:text-slate-800"
              }`}
            >
              <Boxes className="h-5 w-5 sm:h-5 sm:w-5" />
            </div>

            {/* Details */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-semibold tracking-tight sm:text-base ${isFinishedBrick ? "text-slate-900" : "text-slate-700 group-hover:text-slate-900"}`}>
                    Finished Bricks & Pavers
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${
                      isFinishedBrick
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    Plant Stock
                  </span>
                </div>

                {/* Radio selection indicator */}
                <div className="shrink-0">
                  {isFinishedBrick ? (
                    <CheckCircle2 className="h-5 w-5 text-amber-600" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300 transition-colors group-hover:text-slate-400" />
                  )}
                </div>
              </div>

              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Manufactured bricks from finished inventory with size-based tiered pricing, auto-dispatch, and GST billing.
              </p>
            </div>
          </Link>

          {/* Option 2: Purchased Material */}
          <Link
            href="/dashboard/sales/new/material"
            role="radio"
            aria-checked={isMaterialSale}
            className={`group relative flex items-start gap-3.5 rounded-xl border p-3.5 transition-all duration-200 sm:p-4 ${
              isMaterialSale
                ? "border-emerald-500/80 bg-gradient-to-br from-emerald-50/70 via-teal-50/30 to-white shadow-sm ring-2 ring-emerald-500/20"
                : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/70 hover:shadow-xs"
            }`}
          >
            {/* Icon Badge */}
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-11 sm:w-11 ${
                isMaterialSale
                  ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                  : "bg-slate-100 text-slate-600 group-hover:bg-slate-200/80 group-hover:text-slate-800"
              }`}
            >
              <Truck className="h-5 w-5 sm:h-5 sm:w-5" />
            </div>

            {/* Details */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-semibold tracking-tight sm:text-base ${isMaterialSale ? "text-slate-900" : "text-slate-700 group-hover:text-slate-900"}`}>
                    Purchased Raw Material
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${
                      isMaterialSale
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    Direct Resale
                  </span>
                </div>

                {/* Radio selection indicator */}
                <div className="shrink-0">
                  {isMaterialSale ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300 transition-colors group-hover:text-slate-400" />
                  )}
                </div>
              </div>

              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Direct resale of raw inventory (Cement, Fly Ash, Dust, Aggregates, Sand) with real-time WAC cost and margin tracking.
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Sale Form Content */}
      {children}
    </div>
  );
}
