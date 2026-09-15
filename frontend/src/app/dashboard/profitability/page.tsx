"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ComponentType } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Boxes,
  Factory,
  IndianRupee,
  Info,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  UsersRound
} from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { useDashboardProfitability } from "@/modules/dashboard/hooks";
import type { DashboardAnalyticsParams, DashboardPeriod, ProfitabilityConfidence } from "@/modules/dashboard/api";
import { getErrorMessage } from "@/utils/error";

export default function ProfitabilityPage() {
  const searchParams = useSearchParams();
  const { activePlant, plants, roleName } = useDashboardLayoutContext();
  const canView = roleName === "Owner" || roleName === "Manager" || roleName === "Accountant";
  const requestedPlantId = useMemo(() => {
    const requested = searchParams.get("plantId") ?? "";
    return requested && plants.some((plant) => plant.id === requested) ? requested : "";
  }, [plants, searchParams]);
  // null means the user has not overridden the route-provided plant yet.
  // An empty string is a deliberate "All allowed plants" selection and must not
  // fall back to requestedPlantId.
  const [plantIdOverride, setPlantIdOverride] = useState<string | null>(null);
  const [period, setPeriod] = useState<DashboardPeriod>("MTD");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const effectivePlantId = plantIdOverride ?? requestedPlantId;
  const customReady = period !== "CUSTOM" || (!!dateFrom && !!dateTo);
  const params = useMemo<DashboardAnalyticsParams>(
    () => ({
      plantId: effectivePlantId || undefined,
      period,
      ...(period === "CUSTOM" ? { dateFrom, dateTo } : {})
    }),
    [dateFrom, dateTo, effectivePlantId, period]
  );
  const query = useDashboardProfitability(params, canView && customReady);
  const data = query.data;
  const summary = data?.summary;

  if (!canView) {
    return (
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-6 w-6 text-slate-500" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Profitability is available to financial roles</h2>
            <p className="mt-1 text-sm text-slate-600">Your existing operational dashboard and plant access remain unchanged.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-950">Operating Profitability</h1>
              {summary ? <ConfidenceBadge value={summary.confidence} /> : null}
            </div>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">
              Understand plant performance without treating purchases or GST as profit costs. Brick material COGS is estimated from recorded production-cost snapshots.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-slate-600">
              Plant
              <select
                value={effectivePlantId}
                onChange={(event) => setPlantIdOverride(event.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="">All allowed plants</option>
                {plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Period
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}
                className="mt-1 min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
              >
                <option value="TODAY">Today</option>
                <option value="MTD">Month to date</option>
                <option value="YTD">Year to date</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </label>
            {period === "CUSTOM" ? (
              <>
                <label className="text-xs font-semibold text-slate-600">From<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
                <label className="text-xs font-semibold text-slate-600">To<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" /></label>
              </>
            ) : null}
          </div>
        </div>
        <div className="mt-3 text-xs text-slate-500">
          {data ? `${data.metadata.dateFrom} to ${data.metadata.dateTo} · ${data.metadata.timezone}` : activePlant ? `Active workspace: ${activePlant.name}` : "Select a reporting period"}
        </div>
      </section>

      {!customReady ? <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Choose both custom dates to calculate profitability.</div> : null}
      {query.isError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{getErrorMessage(query.error, "Profitability could not be loaded.")}</div> : null}
      {query.isLoading ? <div className="rounded-3xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">Calculating operating profitability…</div> : null}

      {summary ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard title="Net Sales Revenue" value={currency(summary.netSalesRevenue)} note="Sales value excluding GST" icon={ShoppingCart} />
            <MetricCard
              title="Estimated Operating Profit"
              value={currency(summary.estimatedOperatingProfit)}
              note={`${margin(summary.operatingMarginPct)} margin · ${coverage(summary.brickCostCoveragePct)} cost coverage`}
              icon={summary.estimatedOperatingProfit >= 0 ? TrendingUp : TrendingDown}
              tone={summary.estimatedOperatingProfit >= 0 ? "success" : "danger"}
            />
            <MetricCard title="Collections" value={currency(summary.collections)} note="Payments allocated to plant sales" icon={IndianRupee} />
            <MetricCard title="Purchase Spend" value={currency(summary.purchaseSpend)} note="Inventory purchase spend · not COGS" icon={Boxes} />
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
            <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">Cost Breakdown</h2>
                  <p className="mt-1 text-sm text-slate-500">Costs used in the estimated operating-profit calculation.</p>
                </div>
                <ConfidenceBadge value={summary.confidence} />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <CostRow label="Estimated brick material COGS" value={summary.estimatedBrickMaterialCogs} note={`${coverage(summary.brickCostCoveragePct)} brick cost coverage`} icon={Factory} />
                <CostRow label="Material resale COGS" value={summary.materialResaleCogs} note={summary.materialResaleUntrustedCount ? `${summary.materialResaleUntrustedCount} item(s) need cost confirmation` : "Sale-time cost snapshots"} icon={Boxes} />
                <CostRow label="Labour cost" value={summary.labourCost} note="Recorded active labour work" icon={UsersRound} />
                <CostRow label="Operating expenses" value={summary.operatingExpenses} note="Recorded active expenses" icon={Receipt} />
              </div>
            </article>

            <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-950">Business Context</h2>
              <p className="mt-1 text-sm text-slate-500">Important values intentionally kept outside the profit formula.</p>
              <dl className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4">
                <ContextRow label="Billed amount" value={currency(summary.billedAmount)} />
                <ContextRow label="GST collected" value={currency(summary.gstCollected)} />
                <ContextRow label="Purchase spend" value={currency(summary.purchaseSpend)} />
                <ContextRow label="Production material cost incurred" value={currency(summary.productionMaterialCostIncurred)} />
                <ContextRow label="Sales due from period" value={currency(summary.salesDue)} />
              </dl>
            </article>
          </section>

          <MethodologyPanel confidence={summary.confidence} coveragePct={summary.brickCostCoveragePct} note={data?.metadata.accountingNote ?? ""} />

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">Plant Comparison</h2>
                <p className="mt-1 text-sm text-slate-500">Compare operating performance without averaging plant margins.</p>
              </div>
              <Link href="/dashboard/activity" className="text-sm font-semibold text-[#C2410C] hover:underline">View business activity</Link>
            </div>

            {data?.plants.length ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {data.plants.map((row) => (
                  <article key={row.plant.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-slate-950">{row.plant.name}</h3>
                        <p className="mt-1 truncate text-xs text-slate-500">{row.plant.responsibleUser ? `${row.plant.responsibleUser.name} · ${row.plant.responsibleUser.roleName}` : "Responsible person not assigned"}</p>
                      </div>
                      <ConfidenceBadge value={row.confidence} compact />
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <MiniMetric label="Net Sales" value={currency(row.netSalesRevenue)} />
                      <MiniMetric label="Est. Op. Profit" value={currency(row.estimatedOperatingProfit)} valueClass={row.estimatedOperatingProfit >= 0 ? "text-emerald-700" : "text-rose-700"} />
                      <MiniMetric label="Margin" value={margin(row.operatingMarginPct)} />
                      <MiniMetric label="Cost Coverage" value={coverage(row.brickCostCoveragePct)} />
                    </div>
                    <div className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-500">
                      Production {count(row.productionQuantity)} pcs · Expenses {currency(row.operatingExpenses)}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Link href={`/dashboard/activity?plantId=${row.plant.id}`} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700">Activity</Link>
                      <button type="button" onClick={() => setPlantIdOverride(row.plant.id)} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white">Focus plant</button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">No active plant data is available in this scope.</div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

function MetricCard({ title, value, note, icon: Icon, tone = "default" }: { title: string; value: string; note: string; icon: ComponentType<{ className?: string }>; tone?: "default" | "success" | "danger" }) {
  const palette = tone === "success" ? "bg-emerald-50 text-emerald-700" : tone === "danger" ? "bg-rose-50 text-rose-700" : "bg-orange-50 text-[#C2410C]";
  return <article className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"><div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${palette}`}><Icon className="h-5 w-5" /></div><p className="mt-3 text-sm font-medium text-slate-500">{title}</p><p className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{value}</p><p className="mt-2 text-xs text-slate-500">{note}</p></article>;
}

function CostRow({ label, value, note, icon: Icon }: { label: string; value: number; note: string; icon: ComponentType<{ className?: string }>; }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="flex items-start gap-3"><span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm"><Icon className="h-4 w-4" /></span><div><p className="text-sm font-semibold text-slate-800">{label}</p><p className="mt-1 text-xl font-semibold text-slate-950">{currency(value)}</p><p className="mt-1 text-xs text-slate-500">{note}</p></div></div></div>;
}

function ContextRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-4 py-3"><dt className="text-sm text-slate-600">{label}</dt><dd className="text-sm font-semibold text-slate-900">{value}</dd></div>;
}

function MethodologyPanel({ confidence, coveragePct, note }: { confidence: ProfitabilityConfidence; coveragePct: number; note: string }) {
  return (
    <section className={`rounded-3xl border p-5 ${confidence === "LOW" ? "border-amber-300 bg-amber-50" : "border-sky-200 bg-sky-50"}`}>
      <div className="flex items-start gap-3">
        {confidence === "LOW" ? <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-700" /> : <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-sky-700" />}
        <div>
          <h2 className="font-semibold text-slate-950">About this estimate</h2>
          <p className="mt-1 text-sm leading-6 text-slate-700">{note}</p>
          <p className="mt-2 text-xs font-medium text-slate-600">Brick cost coverage: {coverage(coveragePct)}. This is a management estimate, not a statutory P&amp;L.</p>
          <p className="mt-2 text-xs font-medium text-amber-800">If the same labour wages are also entered manually as an Expense, avoid counting them twice when interpreting operating profitability.</p>
        </div>
      </div>
    </section>
  );
}

function ConfidenceBadge({ value, compact = false }: { value: ProfitabilityConfidence; compact?: boolean }) {
  const classes = value === "HIGH" ? "bg-emerald-50 text-emerald-700" : value === "PARTIAL" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700";
  const label = value === "HIGH" ? "High confidence" : value === "PARTIAL" ? "Partial cost coverage" : "Low cost coverage";
  return <span className={`inline-flex rounded-full px-2.5 py-1 font-semibold ${classes} ${compact ? "text-[10px]" : "text-xs"}`}>{label}</span>;
}

function MiniMetric({ label, value, valueClass = "text-slate-900" }: { label: string; value: string; valueClass?: string }) {
  return <div className="rounded-2xl bg-white p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p><p className={`mt-1 text-sm font-semibold ${valueClass}`}>{value}</p></div>;
}

function currency(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "₹0";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function count(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}

function margin(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return `${value.toFixed(1)}%`;
}

function coverage(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0%";
  return `${Math.max(0, Math.min(100, value)).toFixed(value >= 99.95 ? 0 : 1)}%`;
}
