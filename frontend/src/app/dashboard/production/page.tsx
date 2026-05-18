"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Boxes, ClipboardList, Factory, ShieldAlert, Users } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { usePlants } from "@/modules/auth/hooks";
import { useProductionDashboardSummary, useProductionOfflineSync } from "@/modules/production/hooks";
import { getErrorMessage } from "@/utils/error";

const presets = [
  { label: "Today", value: "TODAY" as const },
  { label: "This Week", value: "WEEK" as const },
  { label: "This Month", value: "MONTH" as const },
  { label: "Custom", value: "CUSTOM" as const }
];

export default function ProductionDashboardPage() {
  useProductionOfflineSync();

  const plantsQuery = usePlants();
  const plants = plantsQuery.data ?? [];

  const [plantId, setPlantId] = useState<string>("ALL");
  const [preset, setPreset] = useState<"TODAY" | "WEEK" | "MONTH" | "CUSTOM">("TODAY");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");

  const filters = useMemo(() => ({
    plantId: plantId === "ALL" ? undefined : plantId,
    preset: preset === "CUSTOM" ? undefined : preset,
    fromDate: preset === "CUSTOM" ? fromDate || undefined : undefined,
    toDate: preset === "CUSTOM" ? toDate || undefined : undefined
  }), [plantId, preset, fromDate, toDate]);

  const summaryQuery = useProductionDashboardSummary(filters);
  const data = summaryQuery.data;

  const links = [
    { title: "Daily Production", href: "/dashboard/production/entry", icon: Factory },
    { title: "Production History", href: "/dashboard/production/history", icon: ClipboardList },
    { title: "Finished Goods", href: "/dashboard/production/finished-stock", icon: Boxes },
    { title: "Production Ledger", href: "/dashboard/production/ledger", icon: ClipboardList },
    { title: "Labour & Tracking", href: "/dashboard/production/labour", icon: Users },
    { title: "Damage Entry", href: "/dashboard/production/damage", icon: ShieldAlert },
    { title: "Recipe Management", href: "/dashboard/production/recipes", icon: ClipboardList }
  ];

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <header>
        <h1 className="text-3xl font-semibold text-slate-900">Production Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">Operational summaries for production, stock, damage, and labour.</p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={plantId} onChange={(e) => setPlantId(e.target.value)}>
            <option value="ALL">All Plants</option>
            {plants.map((plant) => (
              <option key={plant.id} value={plant.id}>{plant.name}</option>
            ))}
          </select>

          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={preset} onChange={(e) => setPreset(e.target.value as "TODAY" | "WEEK" | "MONTH" | "CUSTOM")}>
            {presets.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          <input disabled={preset !== "CUSTOM"} type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input disabled={preset !== "CUSTOM"} type="date" className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
      </section>

      {summaryQuery.error && (
        <ErrorState message={getErrorMessage(summaryQuery.error, "Unable to load production dashboard summary.")} />
      )}
      {summaryQuery.isCachedFallback ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Offline mode: showing cached production dashboard summary. Last synced at {summaryQuery.lastProductionDashboardSyncAt ? new Date(summaryQuery.lastProductionDashboardSyncAt).toLocaleString() : "unknown"}.
        </div>
      ) : null}

      {summaryQuery.isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <TableSkeleton columns={4} rows={4} />
        </div>
      ) : !data ? (
        <EmptyState title="No Dashboard Data" description="No summary data available for selected filters." />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard label="Today Production" value={Number(data.todayProduction).toLocaleString()} tone="blue" />
            <KpiCard label="Range Production" value={Number(data.rangeProduction.totalQuantityProduced).toLocaleString()} tone="indigo" />
            <KpiCard label="Available Stock" value={Number(data.finishedStockSummary.totalAvailable).toLocaleString()} tone="emerald" />
            <KpiCard label="Damaged Stock" value={Number(data.damagedStockSummary.totalDamaged).toLocaleString()} tone="rose" />
            <KpiCard label="Labour Cost" value={Number(data.labourCostSummary.totalWageAmount).toLocaleString()} tone="amber" />
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Plant-wise Production</h2>
              <div className="mt-3 space-y-2">
                {data.rangeProduction.plantWise.length === 0 ? <p className="text-sm text-slate-500">No production records in selected period.</p> : data.rangeProduction.plantWise.map((row) => (
                  <div key={row.plantId} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
                    <span className="text-slate-700">{row.plantName}</span>
                    <span className="font-semibold text-slate-900">{Number(row.quantityProduced).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-4">
              <h2 className="text-lg font-semibold text-slate-900">Plant-wise Labour Summary</h2>
              <div className="mt-3 space-y-2">
                {data.labourCostSummary.plantWise.length === 0 ? <p className="text-sm text-slate-500">No labour entries in selected period.</p> : data.labourCostSummary.plantWise.map((row) => (
                  <div key={row.plantId} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
                    <p className="font-semibold text-slate-900">{row.plantName}</p>
                    <p className="text-slate-700">Workers: {row.workerCount} • Entries: {row.entryCount}</p>
                    <p className="text-slate-700">Wage: {Number(row.wageAmount).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </article>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {links.map((item) => (
              <Link key={item.href} href={item.href} className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#C2410C]">
                <div className="flex items-center gap-2 text-slate-900">
                  <item.icon className="h-4 w-4" />
                  <span className="font-semibold">{item.title}</span>
                </div>
              </Link>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

function KpiCard({ label, value, tone }: { label: string; value: string; tone: "blue" | "indigo" | "emerald" | "rose" | "amber" }) {
  const toneClass = {
    blue: "border-blue-200 bg-blue-50 text-blue-900",
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-900",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
    rose: "border-rose-200 bg-rose-50 text-rose-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900"
  }[tone];

  return (
    <article className={`rounded-2xl border p-4 ${toneClass}`}>
      <p className="text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </article>
  );
}

