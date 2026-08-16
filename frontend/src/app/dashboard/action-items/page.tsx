"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Factory, IndianRupee, PackageSearch, UsersRound } from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import type { DashboardAnalyticsParams, DashboardPeriod } from "@/modules/dashboard/api";
import { useDashboardActionItems } from "@/modules/dashboard/hooks";

export default function ActionItemsPage() {
  const { activePlant, roleName } = useDashboardLayoutContext();
  const canUseAllPlants = roleName === "Owner" || roleName === "Manager" || roleName === "Accountant";
  const [scope, setScope] = useState<"ACTIVE_PLANT" | "ALL_ALLOWED">(roleName === "Owner" ? "ALL_ALLOWED" : "ACTIVE_PLANT");
  const [period, setPeriod] = useState<DashboardPeriod>("TODAY");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const customReady = period !== "CUSTOM" || (!!dateFrom && !!dateTo && dateFrom <= dateTo);
  const params = useMemo<DashboardAnalyticsParams>(() => ({
    plantId: scope === "ACTIVE_PLANT" ? activePlant?.id : undefined,
    period,
    ...(period === "CUSTOM" ? { dateFrom, dateTo } : {})
  }), [activePlant?.id, dateFrom, dateTo, period, scope]);
  const query = useDashboardActionItems(params, customReady);
  const data = query.data;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Action Center</h2>
            <p className="mt-1 text-sm text-slate-500">Only unresolved or useful items from the plants and financial scope you are allowed to view.</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            {canUseAllPlants ? (
              <label className="text-xs font-semibold text-slate-600">Scope
                <select value={scope} onChange={(event) => setScope(event.target.value as "ACTIVE_PLANT" | "ALL_ALLOWED")} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                  <option value="ALL_ALLOWED">All allowed plants</option>
                  <option value="ACTIVE_PLANT">{activePlant?.name ?? "Active plant"}</option>
                </select>
              </label>
            ) : null}
            <label className="text-xs font-semibold text-slate-600">Period
              <select value={period} onChange={(event) => setPeriod(event.target.value as DashboardPeriod)} className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                <option value="TODAY">Today</option><option value="MTD">Month to date</option><option value="YTD">Year to date</option><option value="CUSTOM">Custom</option>
              </select>
            </label>
            {period === "CUSTOM" ? <>
              <label className="text-xs font-semibold text-slate-600">From<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
              <label className="text-xs font-semibold text-slate-600">To<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="mt-1 block rounded-xl border border-slate-200 px-3 py-2 text-sm" /></label>
            </> : null}
          </div>
        </div>
      </section>

      {!customReady ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Choose a valid custom date range.</div> : null}
      {query.isLoading ? <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading action items…</div> : null}
      {query.isError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">Action items could not be loaded. No operational data was changed.</div> : null}

      {data ? (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            {data.visibility.operational ? <ActionPanel title="Low raw material" icon={PackageSearch} href={data.links.inventory} empty="No low-stock material in this scope.">
              {data.lowStock.map((row) => <ActionRow key={row.id} title={row.material.name} detail={`${row.plant.name} • ${formatNumber(row.currentQuantity)} ${row.unit.code} available • threshold ${formatNumber(row.lowStockThreshold)}`} />)}
            </ActionPanel> : null}
            {data.visibility.operational ? <ActionPanel title="Critical alerts" icon={AlertTriangle} href={data.links.alerts} empty="No unresolved high/critical alerts.">
              {data.alerts.map((row) => <ActionRow key={row.id} title={row.message} detail={`${row.severity}${row.plant?.name ? ` • ${row.plant.name}` : ""}`} />)}
            </ActionPanel> : null}
            {data.visibility.financial ? <ActionPanel title="Highest customer due" icon={IndianRupee} href={data.links.customers} empty="No customer due in this scope.">
              {data.customerDue.map((row) => <ActionRow key={row.customer.id} title={row.customer.name} detail={`${money(row.amount)} due${row.availableAdvance == null ? "" : ` • ${money(row.availableAdvance)} advance`}`} />)}
            </ActionPanel> : null}
            {data.visibility.financial ? <ActionPanel title="Highest vendor payable" icon={Factory} href={data.links.vendors} empty="No vendor payable in this scope.">
              {data.vendorPayable.map((row) => <ActionRow key={row.vendor.id} title={row.vendor.name} detail={`${money(row.amount)} payable${row.availableAdvance == null ? "" : ` • ${money(row.availableAdvance)} advance`}`} />)}
            </ActionPanel> : null}
            {data.visibility.labour ? <ActionPanel title="Labour outstanding" icon={UsersRound} href={data.links.labour} empty="No labour outstanding in this scope.">
              {data.labourOutstanding.map((row) => <ActionRow key={row.labour.id} title={row.labour.name} detail={`${row.plant.name} • ${money(row.currentOutstanding)} outstanding`} />)}
            </ActionPanel> : null}
          </div>

          {data.visibility.financial ? (
            <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Recent financial activity</h2><p className="text-sm text-slate-500">Latest activity inside the selected period and allowed plant scope.</p></div><Link href="/dashboard/reports" className="text-sm font-semibold text-[#C2410C]">Open reports</Link></div>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <ActivityList title="Sales" rows={data.recentSales.map((row) => ({ id: row.id, title: row.customer.name, detail: `${row.plant.name} • ${money(row.totalAmount)} • ${formatDate(row.salesDate)}` }))} />
                <ActivityList title="Purchases" rows={data.recentPurchases.map((row) => ({ id: row.id, title: row.vendor.name, detail: `${row.material.name} • ${row.plant.name} • ${money(row.totalAmount)}` }))} />
                <ActivityList title="Customer collections" rows={data.recentCollections.map((row) => ({ id: `${row.id}-${row.plant?.id ?? "all"}`, title: row.customer.name, detail: `${money(row.amount)} • ${row.paymentMethod}${row.plant?.name ? ` • ${row.plant.name}` : ""}` }))} />
                <ActivityList title="Vendor payments" rows={data.recentVendorPayments.map((row) => ({ id: row.id, title: row.vendor.name, detail: `${money(row.amount)} • ${row.paymentMethod}${row.plant?.name ? ` • ${row.plant.name}` : ""}` }))} />
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function ActionPanel({ title, icon: Icon, href, empty, children }: { title: string; icon: typeof AlertTriangle; href: string; empty: string; children: React.ReactNode }) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : !!children;
  return <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#C2410C]"><Icon className="h-4 w-4" /></span><h2 className="font-semibold text-slate-900">{title}</h2></div><Link href={href} className="text-xs font-semibold text-[#C2410C]">Open module</Link></div><div className="mt-3 divide-y divide-slate-100">{hasChildren ? children : <p className="py-5 text-sm text-slate-500">{empty}</p>}</div></section>;
}

function ActionRow({ title, detail }: { title: string; detail: string }) {
  return <div className="py-3 first:pt-1"><p className="text-sm font-semibold text-slate-900">{title}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>;
}

function ActivityList({ title, rows }: { title: string; rows: Array<{ id: string; title: string; detail: string }> }) {
  return <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3"><p className="text-sm font-semibold text-slate-800">{title}</p><div className="mt-2 divide-y divide-slate-200">{rows.length ? rows.map((row) => <div key={row.id} className="py-2"><p className="text-sm font-medium text-slate-800">{row.title}</p><p className="text-xs text-slate-500">{row.detail}</p></div>) : <p className="py-3 text-sm text-slate-500">No activity in this period.</p>}</div></div>;
}

function money(value: number) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0); }
function formatNumber(value: number) { return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value || 0); }
function formatDate(value: string) { return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short" }).format(new Date(value)); }
