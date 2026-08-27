import Link from "next/link";
import type { ReactNode } from "react";

export default function NewSaleLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="mb-2 px-2 pt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">What are you selling?</div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/dashboard/sales/new"
            className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-800 transition hover:border-orange-300 hover:bg-orange-50"
          >
            Finished Brick
          </Link>
          <Link
            href="/dashboard/sales/new/material"
            className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-800 transition hover:border-emerald-300 hover:bg-emerald-50"
          >
            Purchased Material
          </Link>
        </div>
      </div>
      {children}
    </div>
  );
}
