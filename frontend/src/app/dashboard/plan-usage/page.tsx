"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchTenantUsage, type TenantUsageSummary } from "@/services/api/usage";

function formatReset(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

export default function PlanUsagePage() {
  const [data, setData] = useState<TenantUsageSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTenantUsage("30D").then(setData).catch((e) => setError(e?.userMessage ?? "Could not load plan usage.")).finally(() => setLoading(false));
  }, []);

  if (loading) return <main className="mx-auto max-w-6xl p-6"><div className="animate-pulse rounded-2xl bg-slate-100 p-12">Loading plan usage…</div></main>;
  if (error || !data) return <main className="mx-auto max-w-6xl p-6"><div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-800">{error || "Plan usage is unavailable."}</div></main>;

  const { planUsage } = data;
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="rounded-3xl bg-slate-950 p-6 text-white sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-300">My Plan & Usage</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="text-3xl font-bold">{planUsage.plan.name}</h1><p className="mt-1 text-slate-300">Status: {planUsage.subscriptionStatus} · {planUsage.billingCycle}</p></div>
          <Link href="/dashboard/subscription" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-950">Manage plan</Link>
        </div>
      </header>

      <section>
        <h2 className="text-xl font-bold text-slate-900">Current allowance</h2>
        <p className="mt-1 text-sm text-slate-600">Sales include normal brick sales and direct purchased-material sales. Monthly limits reset by India calendar month.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {planUsage.quotas.map((q) => {
            const percent = q.limit === null ? 0 : Math.min(100, q.percentage ?? 0);
            const warning = q.state === "WARNING_80" || q.state === "WARNING_90" || q.state === "REACHED";
            return <article key={q.code} className="rounded-2xl border bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-900">{q.label}</h3><p className="text-sm text-slate-500">{q.measurementType === "PERIOD_COUNT" ? "This month" : "Active now"}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${warning ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"}`}>{q.state.replaceAll("_", " ")}</span></div>
              <div className="mt-5 flex items-baseline gap-2"><span className="text-3xl font-bold text-slate-950">{q.used.toLocaleString("en-IN")}</span><span className="text-slate-500">/ {q.limit === null ? "Unlimited" : q.limit.toLocaleString("en-IN")}</span></div>
              {q.limit !== null && <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${warning ? "bg-amber-500" : "bg-emerald-600"}`} style={{ width: `${percent}%` }} /></div>}
              <div className="mt-3 flex justify-between text-xs text-slate-500"><span>{q.remaining === null ? "No limit" : `${q.remaining.toLocaleString("en-IN")} remaining`}</span><span>{q.resetsAt ? `Resets ${formatReset(q.resetsAt)}` : "No reset"}</span></div>
            </article>;
          })}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Active days · 30D</p><p className="mt-2 text-3xl font-bold">{data.activeDays}</p></article>
        <article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Meaningful actions · 30D</p><p className="mt-2 text-3xl font-bold">{data.meaningfulActions.toLocaleString("en-IN")}</p></article>
        <article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Modules used · 30D</p><p className="mt-2 text-3xl font-bold">{data.modulesUsed}</p></article>
      </section>

      <section className="rounded-2xl border bg-white p-5">
        <h2 className="text-lg font-bold">Included features</h2>
        <div className="mt-3 flex flex-wrap gap-2">{planUsage.features.map((feature) => <span key={feature.code} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700">✓ {feature.label}</span>)}</div>
      </section>

      <p className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-900">{planUsage.pricingNote}</p>
    </main>
  );
}
