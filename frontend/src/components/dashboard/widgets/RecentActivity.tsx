"use client";

import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { useActivity } from "@/modules/activity/hooks";

export function RecentActivity({ plantId }: { plantId?: string }) {
  const query = useActivity({ plantId, page: 1, pageSize: 6 });
  const rows = query.data?.rows ?? [];

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Recent Activity</h3>
          <p className="mt-0.5 text-sm text-slate-500">Who did what in your current dashboard scope</p>
        </div>
        <Link href={plantId ? `/dashboard/activity?plantId=${plantId}` : "/dashboard/activity"} className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline">
          View all <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {query.isLoading ? <p className="mt-4 text-sm text-slate-500">Loading recent activity…</p> : null}
      {query.isError ? <p className="mt-4 text-sm text-rose-600">Recent activity is temporarily unavailable.</p> : null}
      {!query.isLoading && !query.isError && rows.length === 0 ? (
        <div className="mt-4 rounded-2xl bg-slate-50 p-5 text-center">
          <History className="mx-auto h-6 w-6 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">No business activity yet</p>
          <p className="mt-1 text-xs text-slate-500">New production, sales, purchases and other meaningful events will appear here.</p>
        </div>
      ) : null}

      {rows.length ? (
        <div className="mt-3 divide-y divide-slate-100">
          {rows.map((row) => (
            <Link key={row.id} href={row.href} className="flex items-start gap-3 py-3 first:pt-1 hover:bg-slate-50">
              <span className="mt-1 h-2 w-2 flex-shrink-0 rounded-full bg-orange-400" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-800">{row.title}</span>
                <span className="mt-0.5 block truncate text-xs text-slate-500">{row.actor?.name ?? "System"} · {row.plant?.name ?? "Tenant-wide"}{row.detail ? ` · ${row.detail}` : ""}</span>
              </span>
              <span className="flex-shrink-0 text-[11px] text-slate-400">{formatTime(row.occurredAt)}</span>
            </Link>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });
}
