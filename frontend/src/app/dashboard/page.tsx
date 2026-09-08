"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ComponentType } from "react";
import {
  AlertTriangle,
  Boxes,
  CalendarDays,
  ClipboardPlus,
  Factory,
  IndianRupee,
  PackagePlus,
  Receipt,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  UsersRound,
  Wallet
} from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { RecentActivity } from "@/components/dashboard/widgets/RecentActivity";
import { useActivity } from "@/modules/activity/hooks";
import {
  useDashboardAlerts,
  useDashboardOverview,
  useDashboardPlantComparison,
  useDashboardProfitability,
  useDashboardTrends
} from "@/modules/dashboard/hooks";
import type { DashboardAnalyticsParams, DashboardPeriod } from "@/modules/dashboard/api";
import type { PlantDto } from "@/types/api";

const quickActions = [
  { title: "Record Production", href: "/dashboard/production/entry", icon: Factory },
  { title: "New Sale", href: "/dashboard/sales/new", icon: ShoppingCart },
  { title: "Record Purchase", href: "/dashboard/material-purchases", icon: PackagePlus },
  { title: "Customer Payment", href: "/dashboard/customers", icon: IndianRupee },
  { title: "Add Expense", href: "/dashboard/expenses/new", icon: Receipt },
  { title: "Adjust Stock", href: "/dashboard/material-adjustments", icon: Boxes }
] as const;

export default function DashboardPage() {
  const { activePlant, plants, roleName } = useDashboardLayoutContext();
  const canUseAllPlants = roleName === "Owner" || roleName === "Manager" || roleName === "Accountant";
  const canManagePlants = roleName === "Owner";
  const canViewProfitability = roleName === "Owner" || roleName === "Manager" || roleName === "Accountant";
  const [scope, setScope] = useState<"ACTIVE_PLANT" | "ALL_ALLOWED">(roleName === "Owner" ? "ALL_ALLOWED" : "ACTIVE_PLANT");
  const [period, setPeriod] = useState<DashboardPeriod>("TODAY");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const customReady = period !== "CUSTOM" || (!!dateFrom && !!dateTo);
  const scopedPlantId = scope === "ACTIVE_PLANT" ? activePlant?.id : undefined;
  const analyticsParams = useMemo<DashboardAnalyticsParams>(
    () => ({
      plantId: scopedPlantId,
      period,
      ...(period === "CUSTOM" ? { dateFrom, dateTo } : {})
    }),
    [scopedPlantId, dateFrom, dateTo, period]
  );

  const overviewQuery = useDashboardOverview(analyticsParams, customReady);
  const trendsQuery = useDashboardTrends(analyticsParams, customReady);
  const comparisonQuery = useDashboardPlantComparison(analyticsParams, customReady && scope === "ALL_ALLOWED" && canUseAllPlants);
  const profitabilityQuery = useDashboardProfitability(analyticsParams, customReady && canViewProfitability);
  const alertsQuery = useDashboardAlerts({ plantId: scopedPlantId, unresolvedOnly: true });
  const controlActivityQuery = useActivity({ plantId: scopedPlantId, page: 1, pageSize: 100 }, customReady && canUseAllPlants);

  const overview = overviewQuery.data;
  const profitability = profitabilityQuery.data;
  const alertRows = alertsQuery.data?.rows ?? [];
  const alerts = alertRows.slice(0, 3);
  const trendRows = (trendsQuery.data?.rows ?? []).slice(-10);

  const cards: Array<{
    title: string;
    value: string;
    note?: string;
    icon: ComponentType<{ className?: string }>;
    tone: "default" | "success" | "danger";
    changePct?: number | null;
    href?: string;
  }> = [];

  if (overview?.operational) {
    cards.push(
      {
        title: `${periodLabel(period)} Production`,
        value: `${formatCount(overview.operational.production.quantity)} pcs`,
        note: `${overview.operational.production.count} entries`,
        icon: Factory,
        tone: "success",
        changePct: overview.operational.production.changePct,
        href: overview.operational.production.href
      },
      {
        title: "Finished Stock",
        value: `${formatCount(overview.operational.finishedStock.availableQuantity)} pcs`,
        note: `${formatCount(overview.operational.finishedStock.damagedQuantity)} damaged`,
        icon: Boxes,
        tone: "default",
        href: overview.operational.finishedStock.href
      },
      {
        title: "Low Raw Material",
        value: formatCount(overview.operational.rawMaterialStock.lowStockCount),
        note: `${overview.operational.rawMaterialStock.itemCount} tracked stock rows`,
        icon: AlertTriangle,
        tone: overview.operational.rawMaterialStock.lowStockCount > 0 ? "danger" : "default",
        href: overview.operational.rawMaterialStock.href
      }
    );
    if (overview.operational.labour) {
      cards.push({
        title: `${periodLabel(period)} Labour Cost`,
        value: formatCurrency(overview.operational.labour.workCost),
        note: `${formatCurrency(overview.operational.labour.outstanding)} outstanding`,
        icon: UsersRound,
        tone: "default",
        changePct: overview.operational.labour.changePct,
        href: overview.operational.labour.href
      });
    }
  }

  if (overview?.financial) {
    cards.push(
      {
        title: `${periodLabel(period)} Sales`,
        value: formatCurrency(overview.financial.sales.amount),
        note: `${overview.financial.sales.count} sales · billed amount`,
        icon: ShoppingCart,
        tone: "success",
        changePct: overview.financial.sales.changePct,
        href: overview.financial.sales.href
      },
      {
        title: `${periodLabel(period)} Collection`,
        value: formatCurrency(overview.financial.customerCollections.amount),
        note: overview.financial.customerCollections.attribution === "TENANT_PAYMENTS" ? "All customer receipts" : "Allocated to sales in this plant scope",
        icon: IndianRupee,
        tone: "success",
        changePct: overview.financial.customerCollections.changePct,
        href: overview.financial.customerCollections.href
      },
      {
        title: "Customer Due",
        value: formatCurrency(overview.financial.customerDue.amount),
        note: overview.financial.customerDue.basis === "CUSTOMER_ACCOUNT_SUMMARY" ? "Tenant account outstanding" : "Due from sales in selected plant scope",
        icon: Wallet,
        tone: "danger",
        href: overview.financial.customerDue.href
      },
      {
        title: "Vendor Payable",
        value: formatCurrency(overview.financial.vendorPayable.amount),
        note: overview.financial.vendorPayable.basis === "VENDOR_ACCOUNT_SUMMARY" ? "Tenant vendor payable" : "Due from purchases in selected plant scope",
        icon: ClipboardPlus,
        tone: "danger",
        href: overview.financial.vendorPayable.href
      },
      {
        title: `${periodLabel(period)} Purchases`,
        value: formatCurrency(overview.financial.purchases.amount),
        note: `${overview.financial.purchases.count} purchases · inventory spend`,
        icon: PackagePlus,
        tone: "default",
        changePct: overview.financial.purchases.changePct,
        href: overview.financial.purchases.href
      },
      {
        title: `${periodLabel(period)} Expenses`,
        value: formatCurrency(overview.financial.expenses.amount),
        note: `${overview.financial.expenses.count} expenses`,
        icon: Receipt,
        tone: "default",
        changePct: overview.financial.expenses.changePct,
        href: overview.financial.expenses.href
      }
    );
  }

  if (profitability?.summary) {
    cards.push({
      title: "Estimated Operating Profit",
      value: formatCurrency(profitability.summary.estimatedOperatingProfit),
      note: `${formatMargin(profitability.summary.operatingMarginPct)} margin · ${formatCoverage(profitability.summary.brickCostCoveragePct)} cost coverage`,
      icon: profitability.summary.estimatedOperatingProfit >= 0 ? TrendingUp : TrendingDown,
      tone: profitability.summary.estimatedOperatingProfit >= 0 ? "success" : "danger",
      href: "/dashboard/profitability"
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Business View</p>
            <p className="mt-1 text-xs text-slate-500">
              {overview?.metadata
                ? `${overview.metadata.dateFrom} to ${overview.metadata.dateTo} • ${overview.metadata.timezone}`
                : "Choose a period and plant scope"}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            {canUseAllPlants ? (
              <label className="text-xs font-medium text-slate-600">
                Scope
                <select
                  value={scope}
                  onChange={(event) => setScope(event.target.value as "ACTIVE_PLANT" | "ALL_ALLOWED")}
                  className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="ALL_ALLOWED">All allowed plants</option>
                  <option value="ACTIVE_PLANT">{activePlant?.name ?? "Active plant"}</option>
                </select>
              </label>
            ) : null}
            <label className="text-xs font-medium text-slate-600">
              Period
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}
                className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="TODAY">Today</option>
                <option value="MTD">Month to date</option>
                <option value="YTD">Year to date</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </label>
            {period === "CUSTOM" ? (
              <>
                <label className="text-xs font-medium text-slate-600">
                  From
                  <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
                <label className="text-xs font-medium text-slate-600">
                  To
                  <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </label>
              </>
            ) : null}
            {canViewProfitability ? <Link href="/dashboard/profitability" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><TrendingUp className="h-4 w-4" /> Profitability</Link> : null}
            <Link href="/dashboard/reports" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              <CalendarDays className="h-4 w-4" /> Reports
            </Link>
          </div>
        </div>
      </section>

      {!customReady ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Choose both custom dates to load the dashboard.</div>
      ) : null}

      {overviewQuery.isCachedFallback ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Offline mode: showing cached data for this exact plant and period. Last synced {formatDateTime(overviewQuery.lastOverviewSyncAt)}.
        </div>
      ) : null}

      {overviewQuery.isError && !overviewQuery.data ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">Dashboard data could not be loaded. Existing operational workflows remain available.</div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <KpiCard key={card.title} {...card} />
        ))}
      </section>

      {profitabilityQuery.isError && canViewProfitability ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Profitability estimate is temporarily unavailable. Existing dashboard values and business workflows are unaffected.</div>
      ) : null}

      {trendRows.length ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Recent Trend</h2>
              <p className="text-sm text-slate-500">Last {trendRows.length} day buckets in the selected period</p>
            </div>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500"><th className="px-2 py-2">Date</th>{overview?.visibility.operational ? <th className="px-2 py-2">Production</th> : null}{overview?.visibility.financial ? <><th className="px-2 py-2">Sales</th><th className="px-2 py-2">Purchases</th><th className="px-2 py-2">Expenses</th></> : null}</tr></thead>
              <tbody>
                {trendRows.map((row) => (
                  <tr key={row.date} className="border-b border-slate-100 last:border-0">
                    <td className="px-2 py-2 font-medium text-slate-700">{row.date}</td>
                    {overview?.visibility.operational ? <td className="px-2 py-2 text-slate-600">{formatCount(row.productionQuantity ?? 0)} pcs</td> : null}
                    {overview?.visibility.financial ? <><td className="px-2 py-2 text-slate-600">{formatCurrency(row.salesAmount ?? 0)}</td><td className="px-2 py-2 text-slate-600">{formatCurrency(row.purchaseAmount ?? 0)}</td><td className="px-2 py-2 text-slate-600">{formatCurrency(row.expenseAmount ?? 0)}</td></> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {comparisonQuery.data?.rows.length ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{roleName === "Owner" ? "Multi-Plant Control Center" : "Plant Comparison"}</h2>
              <p className="text-sm text-slate-500">Same KPI rules, with responsibility, alerts, profitability and recent activity layered on top.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {canViewProfitability ? <Link href="/dashboard/profitability" className="text-sm font-semibold text-[#C2410C] hover:underline">View profitability</Link> : null}
              {canManagePlants ? <Link href="/dashboard/plants" className="text-sm font-semibold text-[#C2410C] hover:underline">Manage responsibility</Link> : null}
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {comparisonQuery.data.rows.map((row) => {
              const meta = plants.find((plant) => plant.id === row.plant.id);
              const plantAlerts = alertRows.filter((alert) => alert.plant?.id === row.plant.id);
              const lastActivity = controlActivityQuery.data?.rows.find((activity) => activity.plant?.id === row.plant.id);
              const profitRow = profitability?.plants.find((item) => item.plant.id === row.plant.id);
              const health = resolvePlantHealth(meta, plantAlerts);
              return (
                <article key={row.plant.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{row.plant.name}</p>
                      <p className={`mt-1 text-xs font-semibold ${health.className}`}>{health.label}</p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 shadow-sm">{plantAlerts.length} alert{plantAlerts.length === 1 ? "" : "s"}</span>
                  </div>

                  <div className="mt-3 rounded-2xl bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Responsible</p>
                    <p className={`mt-1 text-sm font-semibold ${meta?.responsibleUser ? "text-slate-900" : "text-amber-700"}`}>{meta?.responsibleUser?.fullName ?? "Not assigned"}</p>
                    {meta?.responsibleUser ? <p className="mt-0.5 text-xs text-slate-500">{meta.responsibleUser.role.name}</p> : null}
                  </div>

                  {row.operational ? <p className="mt-3 text-sm leading-6 text-slate-600">Production: <strong className="font-semibold text-slate-800">{formatCount(row.operational.productionQuantity)} pcs</strong><br />Finished stock: <strong className="font-semibold text-slate-800">{formatCount(row.operational.finishedAvailable)} pcs</strong></p> : null}
                  {row.financial ? <p className="mt-2 text-sm leading-6 text-slate-600">{profitRow ? <>Net Sales: <strong className="font-semibold text-slate-800">{formatCurrency(profitRow.netSalesRevenue)}</strong></> : <>Sales: <strong className="font-semibold text-slate-800">{formatCurrency(row.financial.salesAmount)}</strong></>}<br />Expenses: <strong className="font-semibold text-slate-800">{formatCurrency(row.financial.expenseAmount)}</strong>{profitRow ? <><br />Est. Op. Profit: <strong className={profitRow.estimatedOperatingProfit >= 0 ? "font-semibold text-emerald-700" : "font-semibold text-rose-700"}>{formatCurrency(profitRow.estimatedOperatingProfit)}</strong><br /><span className="text-xs">Margin {formatMargin(profitRow.operatingMarginPct)} · cost coverage {formatCoverage(profitRow.brickCostCoveragePct)}</span></> : null}</p> : null}

                  <div className="mt-3 border-t border-slate-200 pt-3">
                    <p className="text-xs text-slate-500">Last activity: <span className="font-medium text-slate-700">{lastActivity ? formatRelativeTime(lastActivity.occurredAt) : "No recent activity"}</span></p>
                    <div className="mt-3 flex gap-2">
                      <Link href={`/dashboard/activity?plantId=${row.plant.id}`} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Activity</Link>
                      {canViewProfitability ? <Link href={`/dashboard/profitability?plantId=${row.plant.id}`} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Profitability</Link> : null}
                      {canManagePlants ? <Link href="/dashboard/plants" className="inline-flex min-h-9 flex-1 items-center justify-center rounded-xl bg-slate-950 px-3 text-xs font-semibold text-white hover:bg-slate-800">Plant Control</Link> : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <RecentActivity plantId={scopedPlantId} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.8fr)]">
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold text-slate-900">Quick Actions</h2><p className="text-sm text-slate-500">Existing workflows remain unchanged</p></div>
            <span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#C2410C]">BrickOps</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return <Link key={action.title} href={action.href} className="group rounded-2xl border border-slate-200 bg-[#FCFCFD] p-3 transition hover:border-[#FDBA74] hover:bg-[#FFF7ED]"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 transition group-hover:bg-[#FED7AA] group-hover:text-[#C2410C]"><Icon className="h-5 w-5" /></div><p className="mt-3 text-sm font-semibold text-slate-900">{action.title}</p></Link>;
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">Attention Required</h2><p className="text-sm text-slate-500">Maximum 3 unresolved alerts</p></div><Link href="/dashboard/alerts" className="text-sm font-semibold text-[#C2410C] hover:text-[#9A3412]">View all</Link></div>
          <div className="mt-4 space-y-3">
            {alerts.length ? alerts.map((alert) => (
              <article key={alert.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 gap-3"><div className={`mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl ${alertTone(alert.severity).iconWrap}`}><AlertTriangle className={`h-4 w-4 ${alertTone(alert.severity).icon}`} /></div><div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{alert.message}</p><p className="mt-1 text-xs text-slate-500">{alert.alertType}{alert.plant?.name ? ` • ${alert.plant.name}` : ""}{` • ${formatDateTime(alert.createdAt)}`}</p></div></div><Link href="/dashboard/alerts" className={`inline-flex flex-shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold ${alertTone(alert.severity).button}`}>Review</Link></div></article>
            )) : <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">No unresolved alerts.</div>}
          </div>
        </section>
      </div>
    </div>
  );
}

function KpiCard({ title, value, note, icon: Icon, tone, changePct, href }: { title: string; value: string; note?: string; icon: ComponentType<{ className?: string }>; tone: "default" | "success" | "danger"; changePct?: number | null; href?: string }) {
  const palette = tone === "success" ? { iconWrap: "bg-emerald-50 text-emerald-600", value: "text-emerald-600" } : tone === "danger" ? { iconWrap: "bg-rose-50 text-rose-600", value: "text-rose-600" } : { iconWrap: "bg-[#FFF7ED] text-[#C2410C]", value: "text-slate-900" };
  const content = <article className="h-full rounded-3xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 gap-3"><div className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl ${palette.iconWrap}`}><Icon className="h-5 w-5" /></div><div className="min-w-0"><p className="text-sm font-medium text-slate-500">{title}</p><p className={`mt-1 text-2xl font-semibold tracking-tight ${palette.value}`}>{value}</p></div></div>{changePct !== undefined ? <ChangeBadge value={changePct} /> : null}</div>{note ? <p className="mt-3 text-xs text-slate-500">{note}</p> : null}</article>;
  return href ? <Link href={href}>{content}</Link> : content;
}

function ChangeBadge({ value }: { value: number | null }) {
  if (value === null) return <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-500">New</span>;
  const positive = value >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${positive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}><Icon className="h-3 w-3" />{Math.abs(value).toFixed(1)}%</span>;
}

function resolvePlantHealth(plant: PlantDto | undefined, alerts: Array<{ severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" }>) {
  if (plant?.status === "INACTIVE") return { label: "Inactive", className: "text-slate-500" };
  if (alerts.some((alert) => alert.severity === "CRITICAL")) return { label: "Critical", className: "text-rose-700" };
  if (alerts.length > 0 || !plant?.responsibleUser) return { label: "Needs Attention", className: "text-amber-700" };
  return { label: "Healthy", className: "text-emerald-700" };
}

function periodLabel(period: DashboardPeriod) {
  if (period === "TODAY") return "Today";
  if (period === "MTD") return "MTD";
  if (period === "YTD") return "YTD";
  return "Period";
}

function formatCurrency(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "₹0";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function formatCount(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}

function formatMargin(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "—";
  return `${value.toFixed(1)}%`;
}

function formatCoverage(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0%";
  return `${Math.max(0, Math.min(100, value)).toFixed(value >= 99.95 ? 0 : 1)}%`;
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function formatRelativeTime(value: string) {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  if (!Number.isFinite(diff) || diff < 0) return formatDateTime(value);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  return formatDateTime(value);
}

function alertTone(severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL") {
  if (severity === "CRITICAL" || severity === "HIGH") return { iconWrap: "bg-rose-50", icon: "text-rose-600", button: "border-rose-200 text-rose-700 hover:bg-rose-50" };
  return { iconWrap: "bg-amber-50", icon: "text-amber-600", button: "border-amber-200 text-amber-700 hover:bg-amber-50" };
}
