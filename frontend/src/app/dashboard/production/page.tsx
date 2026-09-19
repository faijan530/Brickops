"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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

  const [plantId, setPlantId] = useState<string>("");
  const [preset, setPreset] = useState<"TODAY" | "WEEK" | "MONTH" | "CUSTOM">("TODAY");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");

  useEffect(() => {
    if (!plants.length) {
      if (plantId) setPlantId("");
      return;
    }
    if (!plantId || !plants.some((plant) => plant.id === plantId)) {
      setPlantId(plants[0].id);
    }
  }, [plantId, plants]);

  const filters = useMemo(() => ({
    plantId: plantId || undefined,
    preset: preset === "CUSTOM" ? undefined : preset,
    fromDate: preset === "CUSTOM" ? fromDate || undefined : undefined,
    toDate: preset === "CUSTOM" ? toDate || undefined : undefined
  }), [plantId, preset, fromDate, toDate]);

  const summaryQuery = useProductionDashboardSummary(filters);
  const data = summaryQuery.data;

  const links = [
    { title: "Daily Production", href: "/dashboard/production/entry", icon: Factory },
    { title: "Production History", href: "/dashboard/production/history", icon: ClipboardList },
    { title: "Brick Stock", href: "/dashboard/production/finished-stock", icon: Boxes },
    { title: "Production Ledger", href: "/dashboard/production/ledger", icon: ClipboardList },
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
            {plants.map((plant) => (
              <option key={plant.id} value={plant.id}>{plant.name}</option>
            ))}
          </select>

          <select className="rounded-xl border border-slate-300 px-3 py-2 text-sm" value={preset} onChange={(e) => setPreset(e.target.value as "TODAY" | "WEEK" | "MONTH" | "CUSTOM")}>
            {presets.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          <input
            type="date"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={fromDate}
            onChange={(e) => {
              setPreset("CUSTOM");
              setFromDate(e.target.value);
            }}
          />
          <input
            type="date"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={toDate}
            onChange={(e) => {
              setPreset("CUSTOM");
              setToDate(e.target.value);
            }}
          />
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
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Today Production" value={Number(data.todayProduction).toLocaleString()} tone="blue" />
            <KpiCard label="Range Production" value={Number(data.rangeProduction.totalQuantityProduced).toLocaleString()} tone="indigo" />
            <KpiCard label="Available Stock" value={Number(data.finishedStockSummary.totalAvailable).toLocaleString()} tone="emerald" />
            <KpiCard label="Damaged Stock" value={Number(data.damagedStockSummary.totalDamaged).toLocaleString()} tone="rose" />
          </section>

          {data.operationsSummary ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-slate-900">Production intelligence</h2>
                <p className="mt-1 text-xs text-slate-500">Posted-output operational signals for the selected period.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <KpiCard
                  label="Reversed Entries"
                  value={Number(data.operationsSummary.reversedProductionCount).toLocaleString()}
                  tone="rose"
                />
                <KpiCard
                  label="Entries With Overrides"
                  value={Number(data.operationsSummary.productionWithOverridesCount).toLocaleString()}
                  tone="amber"
                />
                <KpiCard
                  label="Costed Production"
                  value={Number(data.operationsSummary.costedProductionCount).toLocaleString()}
                  tone="indigo"
                />
                <KpiCard
                  label="Known Direct Cost"
                  value={new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency: "INR",
                    maximumFractionDigits: 0
                  }).format(Number(data.operationsSummary.knownDirectCost || 0))}
                  tone="emerald"
                />
              </div>
              <p className="mt-3 text-xs text-slate-500">
                Known direct cost includes immutable material cost plus explicitly linked labour. Unlinked expenses are not inferred.
              </p>
            </section>
          ) : null}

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

